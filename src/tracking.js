import robot from "./robots.js";

// get the external link that was clicked
export const outbound = e => {

	// find the clicked link
	const link = e.composedPath().find(item => ["A", "AREA"].includes(item.tagName));
	let value = {};

	// check the click leaves the page for another site
	if (link !== undefined && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey
		&& (link.target === "" || link.target === "_self")
		&& link.hostname && link.hostname !== location.hostname) {
		value = {n: link.href};
	}
	return value;
};

// opt the visitor in or out of tracking, or pass null to leave it unchanged, returns whether tracking is allowed
export const consent = (allow = null, key = "slid") => {

	// opt in
	if (allow === true) {
		localStorage.removeItem(key + "-optout");

	// opt out, deleting the userID
	} else if (allow === false) {
		localStorage.setItem(key + "-optout", Date.now());
		localStorage.removeItem(key);
		localStorage.removeItem(key + "-created");
		sessionStorage.removeItem(key);
	}
	return localStorage.getItem(key + "-optout") === null;
};

export default (options = {}) => {
	let settings = {
			expires: 365, // days the userID lasts
			post: false, // post to slid.php instead of requesting slid.json
			url: "/slid." + (options.post ? "php" : "json"), // the endpoint
			key: "slid", // storage key
			...options
		},
		user = null, // the userID
		first = 0, // first visit
		cached = null; // robot verdict from an earlier page

	// get the userID from local storage, or generate, unless the visitor has opted out
	try {
		if (consent(null, settings.key)) {
			const created = localStorage.getItem(settings.key + "-created");
			cached = sessionStorage.getItem(settings.key);
			user = localStorage.getItem(settings.key);

			// create a new userID if there isn't one or it has expired
			if (user === null || (created !== null && Number(created) + settings.expires * 86400000 < Date.now())) {
				first = user === null ? 1 : 0;
				user = crypto.randomUUID();
				localStorage.setItem(settings.key, user);
				localStorage.setItem(settings.key + "-created", Date.now());

			// add a created date to an existing ID without one
			} else if (created === null) {
				localStorage.setItem(settings.key + "-created", Date.now());
			}
		}
	} catch (e) {
		user = null;
	}

	// if we have a userID
	if (user !== null) {

		// setup variables
		let sent = false,
			win = window,
			doc = document,
			landing = !doc.referrer || new URL(doc.referrer).hostname !== location.hostname, // first page of the visit

			// parameters sent with every request
			params = {
				e: "init", // event
				u: user, // userid
				s: location.pathname + location.search, // the current scriptname
				l: navigator.language, // language
				f: first // first visit
				// v: visitor, added once the robot checks resolve
			},
			times = {}, // load times
			exit = {}, // external link clicked

			// send a request, unless the visitor opted out on this page
			send = data => {
				if (consent(null, settings.key)) {
					fetch(settings.post ? settings.url : settings.url + "?" + new URLSearchParams(data), {
						method: settings.post ? "POST" : "HEAD",
						body: settings.post ? new URLSearchParams(data) : null,
						credentials: "omit",
						keepalive: true
					});
				}
			},
			navigate = () => {

				// send the navigate event once per departure
				if (!sent) {
					sent = true;
					elapsed += performance.now() - loaded;
					send({...params, e: "navigate", ...times, d: Math.round(elapsed / 1000), ...exit});

					// clear the clicked link
					exit = {};
				}
			},
			loaded = 0, // when the page became visible
			elapsed = 0, // visible time in milliseconds
			observer = new PerformanceObserver(entryList => {
				const entry = entryList.getEntries()[0];

				// store the load times
				times = {
					i: Math.round(entry.domInteractive) / 1000,
					t: Math.round(entry.domComplete) / 1000
				};
			});

		// retrieve load times
		observer.observe({type: "navigation", buffered: true});

		// remember which external link was clicked
		win.addEventListener("click", e => exit = outbound(e));

		// send on hide, restart the timer on show
		doc.addEventListener("visibilitychange", () => {
			if (doc.visibilityState === "hidden") {
				navigate();
			} else {
				loaded = performance.now();
				sent = false;
			}
		});

		// send when the page is unloaded
		win.addEventListener("pagehide", navigate);

		// reuse the session's verdict
		if (!landing && cached !== null) {
			params.v = cached;

		// run the robot checks
		} else {
			robot().then(isRobot => {
				params.v = isRobot ? "r" : "h";

				// cache the verdict
				try {
					sessionStorage.setItem(settings.key, params.v);
				} catch (e) {

				}

				// send the init event
				if (landing && !sent) {
					send(params);
				}
			});
		}
	}
};
