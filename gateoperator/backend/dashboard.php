
<?php

require_once 'common.php';

$operatorId = requireGateOperator();

try {

    // Get assigned crossing
    $stmt = $pdo->prepare("
        SELECT
            a.assignment_id,
            g.gate_id,
            g.display_name,
            g.block_section,
            g.railway_km_as_in_rti,
            g.controlling_station_name,
            g.station_code,
            g.latitude,
            g.longitude
        FROM gate_operator_assignments a
        JOIN railway_gates g ON a.gate_id = g.gate_id
        WHERE a.operator_user_id = :operator_id
          AND a.is_active = 1
        ORDER BY a.assigned_at DESC
        LIMIT 1
    ");

    $stmt->execute(['operator_id' => $operatorId]);
    $assignment = $stmt->fetch();

    // Get alerts for assigned crossing
    $alerts = [];

    if ($assignment) {

        $stmt = $pdo->prepare("
            SELECT
                t.alert_id,
                t.gate_id,
                t.train_number,
                t.direction,
                t.expected_at,
                t.message,
                t.created_at,
                t.alert_status,
                CASE
                    WHEN a.acknowledgement_id IS NULL
                    THEN 0 ELSE 1
                END AS acknowledged
            FROM train_alerts t
            LEFT JOIN gate_operator_acknowledgements a
                ON t.alert_id = a.alert_id
                AND a.operator_user_id = :operator_id
            WHERE t.gate_id = :gate_id
            ORDER BY t.created_at DESC
            LIMIT 20
        ");

        $stmt->execute([
            'operator_id' => $operatorId,
            'gate_id' => $assignment['gate_id']
        ]);

        $alerts = $stmt->fetchAll();
    }

    // Get verified gate status
    $gateStatus = null;

    if ($assignment) {

        $stmt = $pdo->prepare("
            SELECT
                gate_id,
                gate_status,
                last_opened_at,
                last_closed_at,
                last_up_train_number,
                last_up_train_time,
                last_down_train_number,
                last_down_train_time
            FROM gate_status
            WHERE gate_id = :gate_id
        ");

        $stmt->execute([
            'gate_id' => $assignment['gate_id']
        ]);

        $gateStatus = $stmt->fetch();
    }

    // Get recent activities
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
        LIMIT 20
    ");

    $stmt->execute(['operator_id' => $operatorId]);
    $history = $stmt->fetchAll();

    // Count alerts
    $totalAlerts = count($alerts);
    $unreadAlerts = 0;

    foreach ($alerts as $alert) {
        if (!$alert['acknowledged']) {
            $unreadAlerts++;
        }
    }

    sendResponse(true, 'Dashboard loaded successfully', [
        'assignment' => $assignment ?: null,
        'alerts' => $alerts,
        'gate_status' => $gateStatus ?: null,
        'history' => $history,
        'total_alerts' => $totalAlerts,
        'unread_alerts' => $unreadAlerts,
        'today_activities' => count(array_filter(
            $history,
            fn($item) => date('Y-m-d', strtotime($item['created_at'])) === date('Y-m-d')
        ))
    ]);

} catch (PDOException $e) {

    error_log($e->getMessage());

    http_response_code(500);
    sendResponse(false, 'Unable to load dashboard.');
}
