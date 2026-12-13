"""Firefox smoke test for the device overlay on an ordinary page (actual MV2 add-on, temporary install).

Opens a page that forbids framing, turns the overlay on from the popup page (opened in a tab with the
target tab id), and checks that the device frame loads the site with mobile JS signals, rotates and closes.
"""
import json
import os
import tempfile
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from selenium import webdriver
from selenium.common.exceptions import NoSuchFrameException, StaleElementReferenceException
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

FIXTURE = '<!doctype html><meta name="viewport" content="width=device-width"><h1>Firefox overlay fixture</h1><div style="height:2400px"></div>'


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        self.send_header('Content-Security-Policy', "frame-ancestors 'self'")
        self.end_headers()
        self.wfile.write(FIXTURE.encode())

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
uuid = '22222222-2222-4222-8222-222222222222'
os.environ['MOZ_REMOTE_ALLOW_SYSTEM_ACCESS'] = '1'
options = webdriver.FirefoxOptions()
options.add_argument('-no-remote')
if os.environ.get('VIEWGRID_FIREFOX_BINARY'):
    options.binary_location = os.environ['VIEWGRID_FIREFOX_BINARY']
if os.environ.get('VIEWGRID_FIREFOX_HEADED') != '1':
    options.add_argument('-headless')
options.set_preference('extensions.webextensions.uuids', json.dumps({'viewgrid@viewgrid.dev': uuid}))
driver = webdriver.Firefox(options=options)
driver.set_window_size(1400, 900)
wait = WebDriverWait(driver, 25, ignored_exceptions=(StaleElementReferenceException, NoSuchFrameException))
package_dir = tempfile.TemporaryDirectory()


def device_script(script):
    """Runs a script in the device frame: page -> overlay page (window.frames[0]) -> device frame."""
    driver.switch_to.window(page_handle)
    driver.switch_to.default_content()
    driver.switch_to.frame(0)
    driver.switch_to.frame(driver.find_element(By.CSS_SELECTOR, 'iframe[name="viewgrid:device"]'))
    try:
        return driver.execute_script(script)
    finally:
        driver.switch_to.default_content()


try:
    package = Path(package_dir.name) / 'viewgrid-firefox.zip'
    with zipfile.ZipFile(package, 'w') as z:
        for p in Path('dist/firefox').rglob('*'):
            if p.is_file():
                z.write(p, p.relative_to('dist/firefox'))
    assert driver.execute('INSTALL_ADDON', {'path': str(package), 'temporary': True})['value'] == 'viewgrid@viewgrid.dev'

    driver.get(base)
    page_handle = driver.current_window_handle
    driver.switch_to.new_window('tab')
    driver.get(f'moz-extension://{uuid}/popup.html')
    tab_id = driver.execute_async_script(
        # Firefox match patterns cannot carry a port, so filter the tab list instead.
        'const done=arguments[arguments.length-1]; browser.tabs.query({}).then(t=>done(t.find(x=>x.url===arguments[0]).id), e=>done(String(e)));', base)
    assert isinstance(tab_id, int), tab_id
    driver.get(f'moz-extension://{uuid}/popup.html?tab={tab_id}')
    toggle_xpath = "//button[contains(., 'Show device on this page')]"
    wait.until(lambda d: d.find_elements(By.XPATH, toggle_xpath))
    driver.find_element(By.XPATH, toggle_xpath).click()
    wait.until(lambda d: d.find_element(By.XPATH, toggle_xpath).get_attribute('aria-pressed') == 'true')
    popup_handle = driver.current_window_handle

    driver.switch_to.window(page_handle)
    wait.until(lambda d: d.execute_script("return document.querySelectorAll('viewgrid-device-overlay').length") == 1)
    wait.until(lambda _: (device_script('return document.querySelector("h1") && document.querySelector("h1").textContent') or '') == 'Firefox overlay fixture')
    signals = device_script('return {ua: navigator.userAgent, width: innerWidth, touch: navigator.maxTouchPoints, coarse: matchMedia("(pointer: coarse)").matches}')
    assert 'iPhone' in signals['ua'] and signals['width'] == 393 and signals['touch'] >= 1 and signals['coarse'], signals
    assert 'iPhone' not in driver.execute_script('return navigator.userAgent')
    print('PASS Firefox overlay: device loads a framing-protected site with mobile JS signals', signals, flush=True)

    driver.switch_to.frame(0)
    driver.find_element(By.CSS_SELECTOR, 'button[aria-label="Rotate"]').click()
    driver.switch_to.default_content()
    wait.until(lambda _: device_script('return innerWidth') == 852)
    print('PASS Firefox overlay: toolbar rotates the device', flush=True)

    driver.switch_to.frame(0)
    driver.find_element(By.CSS_SELECTOR, 'button[aria-label="Close device (Esc)"]').click()
    driver.switch_to.default_content()
    wait.until(lambda d: d.execute_script("return document.querySelectorAll('viewgrid-device-overlay').length") == 0)
    driver.switch_to.window(popup_handle)
    wait.until(lambda d: d.find_element(By.XPATH, toggle_xpath).get_attribute('aria-pressed') == 'false')
    print('PASS Firefox overlay: closes from its toolbar and the popup follows', flush=True)
finally:
    driver.quit()
    server.shutdown()
    package_dir.cleanup()
