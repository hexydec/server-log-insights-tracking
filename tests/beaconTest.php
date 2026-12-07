<?php
declare(strict_types = 1);
use hexydec\serverloginsights\tracking\beacon;

final class beaconTest extends \PHPUnit\Framework\TestCase {

	protected string $file;

	// setup a valid beacon request and an empty log
	protected function setUp() : void {
		$this->file = \tempnam(\sys_get_temp_dir(), 'sli');
		$_SERVER['REQUEST_METHOD'] = 'POST';
		$_SERVER['REQUEST_URI'] = '/slid.php';
		$_SERVER['REMOTE_ADDR'] = '203.0.113.1';
		$_SERVER['SERVER_PROTOCOL'] = 'HTTP/1.1';
		$_SERVER['HTTP_REFERER'] = 'https://example.com/page';
		$_SERVER['HTTP_USER_AGENT'] = 'Mozilla/5.0';
		$_POST = [
			'e' => 'init',
			'u' => '0b6c1f4e-3a2d-4c8e-9f1a-2b3c4d5e6f70',
			's' => '/page?a=b'
		];
	}

	protected function tearDown() : void {
		\unlink($this->file);
	}

	public function testRecordsBeacon() : void {
		$obj = new beacon(['file' => $this->file]);
		$this->assertTrue($obj->record());
		$this->assertEquals(204, \http_response_code());
		$this->assertMatchesRegularExpression(
			'#^203\.0\.113\.1 - - \[[^\]]+\] "GET /slid\.php\?e=init&u=0b6c1f4e-3a2d-4c8e-9f1a-2b3c4d5e6f70&s=%2Fpage%3Fa%3Db HTTP/1\.1" 204 0 "https://example\.com/page" "Mozilla/5\.0"\n$#',
			\file_get_contents($this->file)
		);
	}

	public function testDropsUnknownParameters() : void {
		$_POST['x'] = 'dropped';
		$obj = new beacon(['file' => $this->file]);
		$obj->record();
		$this->assertStringNotContainsString('dropped', \file_get_contents($this->file));
	}

	public function testRejectsGet() : void {
		$_SERVER['REQUEST_METHOD'] = 'GET';
		$obj = new beacon(['file' => $this->file]);
		$this->assertFalse($obj->record());
		$this->assertEquals(405, \http_response_code());
		$this->assertEquals('', \file_get_contents($this->file));
	}

	public function testRejectsMissingParameters() : void {
		foreach (['e', 'u', 's'] AS $key) {
			$post = $_POST;
			unset($_POST[$key]);
			$obj = new beacon(['file' => $this->file]);
			$this->assertFalse($obj->record(), $key);
			$this->assertEquals(400, \http_response_code(), $key);
			$_POST = $post;
		}
		$this->assertEquals('', \file_get_contents($this->file));
	}

	public function testRejectsArrays() : void {
		$_POST['n'] = ['a', 'b'];
		$obj = new beacon(['file' => $this->file]);
		$this->assertFalse($obj->record());
		$this->assertEquals(400, \http_response_code());
		$this->assertEquals('', \file_get_contents($this->file));
	}

	public function testEscapesHeaders() : void {
		$_SERVER['HTTP_USER_AGENT'] = "Mozilla\"\n203.0.113.2 - - \\";
		$obj = new beacon(['file' => $this->file]);
		$obj->record();
		$log = \file_get_contents($this->file);
		$this->assertStringEndsWith('"Mozilla\\x22\\x0A203.0.113.2 - - \\x5C"'."\n", $log);
		$this->assertEquals(1, \substr_count($log, "\n"));
	}
}
