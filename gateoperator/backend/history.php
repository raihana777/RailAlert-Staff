
<?php

require_once 'common.php';

$operatorId = requireGateOperator();

try {

    $stmt = $pdo->prepare("
        SELECT
            log_id,
            gate_id,
            alert_id,
            activity,
            created_at
        FROM gate_operation_logs
        WHERE operator_user_id = :operator_id
        ORDER BY created_at DESC
        LIMIT 100
    ");

    $stmt->execute([
        'operator_id' => $operatorId
    ]);

    sendResponse(
        true,
        'Operation history loaded successfully',
        ['history' => $stmt->fetchAll()]
    );

} catch (PDOException $e) {

    error_log($e->getMessage());

    http_response_code(500);
    sendResponse(false, 'Unable to load operation history.');
}
