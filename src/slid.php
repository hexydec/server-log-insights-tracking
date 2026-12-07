<?php
// copy into the root of your website, it records the tracking script's beacons to their own log
declare(strict_types=1);
require __DIR__.'/../vendor/autoload.php';

// capture beacon data
$obj = new \hexydec\serverloginsights\tracking\beacon();
$obj->record();
