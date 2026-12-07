<?php
declare(strict_types = 1);
namespace hexydec\serverloginsights\tracking;

class beacon {

	public string $file; // the log file
	public array $keys = ['e', 'u', 's', 'l', 'f', 'v', 'i', 't', 'd', 'n']; // the parameters to keep

	public function __construct(array $config = []) {
		$this->file = \dirname($_SERVER['DOCUMENT_ROOT']).'/logs/sli-beacons.log';
		foreach ($config AS $key => $value) {
			$this->{$key} = $value;
		}
	}

	/**
	 * Writes the posted beacon to the log as an Nginx combined line, with the parameters moved into the querystring
	 *
	 * @return bool Whether the beacon was written
	 */
	public function record() : bool {
		$written = false;

		// extract vars
		$params = \array_intersect_key($_POST, \array_flip($this->keys));

		// check request method
		if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
			\http_response_code(405);

		// check required variables were sent
		} elseif (!isset($params['e'], $params['u'], $params['s'])) {
			\http_response_code(400);

		// check all values are strings
		} elseif (!\array_all($params, fn (mixed $value) : bool => \is_string($value))) {
			\http_response_code(400);
		} else {

			// build GET request and write log line
			$href = \parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH).'?'.\http_build_query($params, '', '&', PHP_QUERY_RFC3986);
			$line = \sprintf(
				'%s - - [%s] "GET %s %s" 204 0 "%s" "%s"'."\n",
				$_SERVER['REMOTE_ADDR'],
				\date('d/M/Y:H:i:s O'),
				self::escape($href),
				self::escape($_SERVER['SERVER_PROTOCOL'] ?? 'HTTP/1.1'),
				self::escape($_SERVER['HTTP_REFERER'] ?? '-'),
				self::escape($_SERVER['HTTP_USER_AGENT'] ?? '-')
			);

			// write the line to the log
			$written = \file_put_contents($this->file, $line, FILE_APPEND | LOCK_EX) !== false;
			\http_response_code($written ? 204 : 500);
		}
		\header('Cache-Control: no-store');
		return $written;
	}

	/**
	 * Escapes a value as Nginx does in its access log, so a crafted header cannot break the line or inject another
	 *
	 * @param string $value The value to escape
	 * @return string The value with quotes, backslashes and bytes outside printable ASCII written as \xHH
	 */
	protected static function escape(string $value) : string {
		return \preg_replace_callback('/[\x00-\x1F\x7F-\xFF"\\\\]/', fn (array $match) : string => '\\x'.\strtoupper(\bin2hex($match[0])), $value);
	}
}
