
<?php

require_once 'common.php';

$operatorId = requireGateOperator();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    sendResponse(false, 'POST method required.');
}

$input = json_decode(file_get_contents('php://input'), true);

$alertId = filter_var(
    $input['alert_id'] ?? null,
    FILTER_VALIDATE_INT
);

if (!$alertId || $alertId < 1) {
    http_response_code(400);
    sendResponse(false, 'Valid alert ID required.');
}

try {

    // Check whether alert belongs to operator's assigned gate
    $stmt = $pdo->prepare("
        SELECT t.alert_id, t.gate_id
        FROM train_alerts t
        JOIN gate_operator_assignments a
            ON a.gate_id = t.gate_id
        WHERE t.alert_id = :alert_id
          AND a.operator_user_id = :operator_id
          AND a.is_active = 1
          AND t.alert_status = 'Active'
    ");

    $stmt->execute([
        'alert_id' => $alertId,
        'operator_id' => $operatorId
    ]);

    $alert = $stmt->fetch();

    if (!$alert) {
        http_response_code(404);
        sendResponse(false, 'Alert not found or not assigned to you.');
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        INSERT INTO gate_operator_acknowledgements
            (alert_id, operator_user_id)
        VALUES
            (:alert_id, :operator_id)
        ON DUPLICATE KEY UPDATE
            alert_id = VALUES(alert_id)
    ");

    $stmt->execute([
        'alert_id' => $alertId,
        'operator_id' => $operatorId
    ]);

    $stmt = $pdo->prepare("
        INSERT INTO gate_operation_logs
            (operator_user_id, gate_id, alert_id, activity)
        VALUES
            (:operator_id, :gate_id, :alert_id, :activity)
    ");

    $stmt->execute([
        'operator_id' => $operatorId,
        'gate_id' => $alert['gate_id'],
        'alert_id' => $alertId,
        'activity' => 'Train alert acknowledged'
    ]);

    $pdo->commit();

    sendResponse(true, 'Train alert acknowledged successfully.');

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log($e->getMessage());

    http_response_code(500);
    sendResponse(false, 'Unable to acknowledge alert.');
}
