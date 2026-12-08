<?php
declare(strict_types=1);
function summary(): array {
    return ['runtime'=>'PHP','runtimeVersion'=>PHP_VERSION,'sapi'=>PHP_SAPI,'os'=>PHP_OS_FAMILY,'workspace'=>'Configured workspace','limits'=>['memory'=>ini_get('memory_limit'),'executionSeconds'=>ini_get('max_execution_time')],'source'=>'runtime','unknown'=>['host administrator configuration']];
}
