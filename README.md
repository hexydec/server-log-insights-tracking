# Server Log Insights Tracking Code

This repository provides tracking code for [Server Log Insights](https://serverloginsights.com), a server logs analytics tool.

## Usage

Add this repository as a dependency in your `package.json` file using NPM:

```
npm i --save hexydec/server-log-insights-tracking#main
```

You can build the tracking into your javascript bundle like this:

```javascript
import tracking from "server-log-insights-tracking";

document.addEventListener("DOMContentLoaded", () => {
	tracking();
});
```

The tracking code must run on a page served over HTTPS, as it generates the user ID with `crypto.randomUUID()`, which browsers only provide in a secure context.

Options can be passed as an object, and are merged with the defaults:

```javascript
tracking({
	expires: 180,
	url: "/the-base-address-of-my-website/slid.json"
});
```

| Option | Default | Description |
|--------|---------|-------------|
| `expires` | `365` | The number of days the user ID lasts from when it was created, after which the visitor is given a new one |
| `post` | `false` | Sends the data in the querystring of a request to `slid.json`. Set to `true` to post it to `slid.php`, which writes its own log, see below |
| `url` | `/slid.json`, or `/slid.php` when `post` is `true` | The address the data is sent to |

### Beacon Endpoint

The tracking code can send its data in one of two ways:

| Endpoint | Option | How the data is recorded | Consent |
|----------|--------|--------------------------|---------|
| `/slid.json` | `post: false` (default) | Sent in the querystring of a `HEAD` request, so it is recorded in your website's access log with everything else. No PHP is needed | The data stays in your access logs for as long as they are kept, so visitors must consent first, for example through a cookie banner |
| `/slid.php` | `post: true` | Posted to a PHP script that writes it to a log of its own, which can be wiped once Server Log Insights has imported it. Your website's access log only records the request to `/slid.php`, not the data | Designed to qualify for PECR's exemption for analytics, alongside an opt-out |

#### Without PHP

Place [`src/slid.json`](src/slid.json) in the root of your website. The file doesn't have to exist for the data to reach your logs, but without it every beacon is logged as a 404.

#### With PHP

Set `post: true`, so the data is sent in the request body and the access log only records that `/slid.php` was requested:

```javascript
tracking({
	post: true
});
```

Install the PHP package with Composer, it requires PHP 8.4 or later:

```
composer require hexydec/server-log-insights-tracking:dev-main
```

Then copy [`src/slid.php`](src/slid.php) into the root of your website, updating the path to Composer's autoloader if your `vendor` folder is elsewhere. Settings can be passed to the `beacon` class as an array:

```php
(new \hexydec\serverloginsights\tracking\beacon([
	'file' => '/var/www/vhosts/example.com/logs/sli-beacons.log'
]))->record();
```

| Setting | Default | Description |
|---------|---------|-------------|
| `file` | `logs/sli-beacons.log` in the folder above the document root | Where the log is written. Keep it outside the document root, so it can't be downloaded |

Each beacon is written as an Nginx combined log line, with the posted data moved into the querystring of a `GET` request, so Server Log Insights imports it like any other log. Parameters other than those below are dropped, and the referrer and user agent are escaped as Nginx does, so a crafted header can't add lines to the log.

### Opting Out

`consent()` opts the visitor in or out of tracking, and returns whether tracking is allowed:

| Call | Effect |
|------|--------|
| `consent(false)` | Opts the visitor out. It stores an opt-out flag and deletes their user ID, and nothing more is sent, including from the page they are on |
| `consent(true)` | Opts the visitor back in. They are given a new user ID on their next page view |
| `consent()` | Changes nothing, so you can show whether the visitor has opted out |

For example, from a button in your privacy policy:

```javascript
import tracking, {consent} from "server-log-insights-tracking";

document.addEventListener("DOMContentLoaded", () => {
	const button = document.querySelector(".optout");
	tracking();
	button.disabled = !consent();
	button.addEventListener("click", () => button.disabled = !consent(false));
});
```

If you set the `key` option, pass the same key as the second argument, `consent(false, "mykey")`.

## Data Collected

An `init` request is sent when a visitor arrives on the site from elsewhere, and a `navigate` request each time a page is hidden or left.

| Parameter | Sent with | Description |
|-----------|-----------|-------------|
| `e` | All | The event, `init` or `navigate` |
| `u` | All | The user ID, a random UUID generated on the visitor's first page view |
| `s` | All | The path and querystring of the page |
| `l` | All | The browser's language |
| `f` | All | `1` when the user ID was generated on this page view, otherwise `0` |
| `v` | All | The robot check verdict, `h` for human or `r` for robot, left out when the visitor leaves before the checks finish |
| `i` | `navigate` | Seconds from the start of the page load until the page was interactive |
| `t` | `navigate` | Seconds from the start of the page load until the page finished loading |
| `d` | `navigate` | Seconds the page was visible for |
| `n` | `navigate` | The address of the external link the visitor followed to leave the site |

### Storage

| Storage | Key | Description |
|---------|-----|-------------|
| `localStorage` | `slid` | The user ID |
| `localStorage` | `slid-created` | When the user ID was created, to expire it |
| `localStorage` | `slid-optout` | When the visitor opted out, only set once they have |
| `sessionStorage` | `slid` | The robot check verdict, reused by later pages in the same visit |

The robot checks read properties of the browser and its graphics hardware to compare them for consistency, but only the verdict is sent. If storage is blocked, nothing is sent.

## Licence

The MIT License (MIT). Please see [License File](LICENSE) for more information.

## Bot Detection & Test Suites

The tracking script includes a bot detection module (`src/robots.js`) that runs a set of checks in the browser. The automation markers (`phantom`, `webdriver`, `writable`, `selenium`, `playwright`, `cdp`, `chrome`, `iframe` and `worker`) are conclusive on their own, while the hardware ones (`tampering` and `accelerated`) only count when they agree with each other. [`tests/robot.html`](tests/robot.html) runs the checks and shows each result and the verdict.

The suites in `e2e/` are run with [Playwright](https://playwright.dev/), which serves the project itself at `http://127.0.0.1:8080/server-log-insights-tracking/` using `e2e/server.js`. Install the browsers once with `npx playwright install`.

| Suite | What it tests |
|-------|---------------|
| `test.spec.js` | An automated browser with nothing hidden is detected as a robot |
| `integrity.test.js` | A fresh iframe and a worker report the same values as a real page, so the consistency checks don't convict real browsers |
| `navlink.test.js` | Which clicks are recorded as the external link a visitor left by |
| `tracking.test.js` | The `init` and `navigate` requests the tracking code sends, with and without options |
| `spoof.test.js` | Each evasion a bot author could build from reading `robots.js`, asserting the specific checks that still catch it |
| `stealth.test.js` | [puppeteer-extra-plugin-stealth](https://www.npmjs.com/package/puppeteer-extra-plugin-stealth), the most widely used evasion toolkit, in several profiles |

The spoof and stealth suites target Chromium and its debugger protocol, so they only run in the `chromium` project. The evasions they share are in `e2e/evasions.js`.

### Spoof Tests

Each test applies an evasion before the page loads, then asserts the result of the checks it targets and that the verdict is still `a Robot`. A failing test means the evasion beat a check it was expected not to.

| Test | Evasion | Caught by |
|------|---------|-----------|
| PhantomJS globals | Adds `window.callPhantom` | `phantom` |
| Selenium globals | Adds the ChromeDriver `$cdc_` global | `selenium` |
| Playwright binding | Adds `window.__playwright__binding__` | `playwright` |
| Webdriver on the navigator | Redefines `navigator.webdriver` as `false` on the object | `writable` |
| Webdriver on the prototype | Replaces the getter on `Navigator.prototype` | `writable` |
| User agent | Presents a different user agent in the page | `worker` |
| Hardware | Reports 8 cores and 8GB of memory | `worker` |
| Platform | Reports a different `navigator.platform` | `worker` |
| `window.chrome` shim | Adds the object desktop Chrome exposes, passing `chrome` | `cdp` |
| Plain `getParameter` | Replaces WebGL's `getParameter` to name a real GPU, passing `accelerated` | `tampering`, `worker` |
| Call-trapping proxy | Wraps `getParameter` in a proxy that only traps calls | `tampering`, `worker` |
| Masked function | A replacement whose `toString` and `name` look native | `tampering`, `worker` |
| Fully trapped proxy | A proxy that masks `toString` and throws like a native method, passing `tampering` | `worker` |
| Fully trapped proxy with a faked worker | Also replaces `Worker` so it answers with the page's own values, passing `worker` | `cdp` |
| Every evasion combined | All of the above in a browser launched with `--disable-blink-features=AutomationControlled` and GPU flags | `cdp` |

Init scripts run in every frame, including a fresh iframe, so the `iframe` check doesn't catch evasions injected this way. It catches scripts injected into the top page alone.

### Stealth Plugin Tests

| Profile | What it adds to the plugin | Caught by |
|---------|-----------------------------|-----------|
| Default stealth | Nothing, every built-in evasion | `cdp`, `worker` |
| Stealth with GPU flags | Flags requesting hardware WebGL | `cdp`, `worker` |
| Stealth with GPU, WebGL proxy and faked worker | GPU flags, the fully trapped WebGL proxy and the faked worker | `cdp` |
| Stealth headed | A visible browser window | `cdp`, `worker` |

### Running the tests

```bash
# Run everything
npx playwright test

# Run the adversarial suites
npx playwright test e2e/spoof.test.js e2e/stealth.test.js --project=chromium

# Run one test by name, with a visible browser
npx playwright test -g "Fully trapped" --headed
```

The PHP beacon has its own tests, run with PHPUnit:

```bash
composer install
composer test
```

To open the robot check page in your own browser, start the server with `node e2e/server.js` and go to [http://127.0.0.1:8080/server-log-insights-tracking/tests/robot.html](http://127.0.0.1:8080/server-log-insights-tracking/tests/robot.html).
