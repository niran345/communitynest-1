package com.communitynest.visitors;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.community.UnitRepository;
import com.communitynest.integrations.WebhookService;
import com.communitynest.notify.NotificationService;
import com.communitynest.vehicles.*;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.qrcode.QRCodeWriter;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Gatehouse & security tools:
 *  - QR code image for a visitor pass (residents share it with their guest)
 *  - Scan / verify a QR token, check visitors in and out
 *  - Licence-plate lookup: is this car a resident's, a visitor's with a valid permit, or unknown?
 *  - Plate-based entry for LPR cameras / gate controllers (POST /api/gate/plate-event)
 */
@RestController
@RequestMapping("/api")
public class GateController {

    public record PlateEvent(String plate, String plateState, String direction, String gateName, String method) {}

    private final VisitorPassRepository passes;
    private final GateLogRepository logs;
    private final VehicleRepository vehicles;
    private final ParkingPermitRepository permits;
    private final ParkingViolationRepository violations;
    private final UnitRepository units;
    private final NotificationService notify;
    private final WebhookService webhooks;

    public GateController(VisitorPassRepository passes, GateLogRepository logs, VehicleRepository vehicles,
                          ParkingPermitRepository permits, ParkingViolationRepository violations, UnitRepository units,
                          NotificationService notify, WebhookService webhooks) {
        this.passes = passes;
        this.logs = logs;
        this.vehicles = vehicles;
        this.permits = permits;
        this.violations = violations;
        this.units = units;
        this.notify = notify;
        this.webhooks = webhooks;
    }

    /** PNG QR code for a pass (owner or staff only). */
    @GetMapping(value = "/visitor-passes/{id}/qr", produces = MediaType.IMAGE_PNG_VALUE)
    public byte[] qr(@PathVariable Long id) throws Exception {
        VisitorPass p = passes.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Visitor pass"));
        if (!CurrentUser.isStaff() && !CurrentUser.id().equals(p.getOwnerUserId())) throw ApiException.forbidden();
        var matrix = new QRCodeWriter().encode("CNPASS:" + p.getToken(), BarcodeFormat.QR_CODE, 512, 512);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix, "PNG", out);
        return out.toByteArray();
    }

    /** Guard scans a QR code: returns whether to let the visitor in, without recording entry. */
    @GetMapping("/visitors/verify/{token}")
    @Transactional(readOnly = true)
    public Map<String, Object> verify(@PathVariable String token) {
        VisitorPass p = byToken(token);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pass", p);
        res.put("valid", isValidNow(p));
        res.put("reason", reason(p));
        res.put("unit", units.findById(p.getUnitId() == null ? -1L : p.getUnitId())
                .map(u -> (u.getBuilding() + " " + u.getNumber()).trim()).orElse(""));
        return res;
    }

    @PostMapping("/visitors/check-in/{token}")
    @Transactional
    public GateLog checkIn(@PathVariable String token, @RequestParam(defaultValue = "Main gate") String gate) {
        CurrentUser.requireStaff();
        VisitorPass p = byToken(token);
        boolean ok = isValidNow(p);
        GateLog log = log("IN", p.getVehiclePlate(), p.getVehicleState(), p.getGuestName(), p.getId(), null,
                p.getUnitId(), "QR", gate, ok, ok ? null : reason(p));
        if (ok) {
            p.setUsesCount(p.getUsesCount() + 1);
            if ("ONE_TIME".equals(p.getType()) || "DELIVERY".equals(p.getType()) || "RIDESHARE".equals(p.getType())
                    || (p.getMaxUses() > 0 && p.getUsesCount() >= p.getMaxUses() && !"PERMANENT".equals(p.getType())
                    && !"RECURRING".equals(p.getType()))) {
                p.setStatus("USED");
            }
            notify.toUser(p.getCommunityId(), p.getOwnerUserId(), "Your guest has arrived",
                    p.getGuestName() + " checked in at " + gate, "visitors");
            webhooks.publish(p.getCommunityId(), "visitor.checked_in", Map.of("passId", p.getId(),
                    "guest", p.getGuestName(), "gate", gate, "plate", String.valueOf(p.getVehiclePlate())));
        }
        return log;
    }

    @PostMapping("/visitors/check-out/{token}")
    @Transactional
    public GateLog checkOut(@PathVariable String token, @RequestParam(defaultValue = "Main gate") String gate) {
        CurrentUser.requireStaff();
        VisitorPass p = byToken(token);
        webhooks.publish(p.getCommunityId(), "visitor.checked_out", Map.of("passId", p.getId(), "gate", gate));
        return log("OUT", p.getVehiclePlate(), p.getVehicleState(), p.getGuestName(), p.getId(), null,
                p.getUnitId(), "QR", gate, true, null);
    }

    /** Licence-plate lookup for guards and patrol (also used by the parking enforcement screen). */
    @GetMapping("/vehicles/lookup")
    @Transactional(readOnly = true)
    public Map<String, Object> lookup(@RequestParam String plate) {
        CurrentUser.requireStaff();
        Long cid = CurrentUser.communityId();
        String p = Vehicle.normalize(plate);
        List<Vehicle> cars = vehicles.findByCommunityIdAndPlate(cid, p);
        List<ParkingPermit> activePermits = permits.findByCommunityIdAndPlateAndStatus(cid, p, "ACTIVE").stream()
                .filter(x -> x.getEndsAt() == null || x.getEndsAt().isAfter(LocalDateTime.now())).toList();
        List<VisitorPass> activePasses = passes.findByCommunityIdAndVehiclePlateAndStatus(cid, p, "ACTIVE").stream()
                .filter(this::isValidNow).toList();
        List<ParkingViolation> history = violations.findTop10ByCommunityIdAndPlateOrderByIdDesc(cid, p);
        String verdict;
        if (cars.stream().anyMatch(c -> "BANNED".equals(c.getStatus()))) verdict = "BANNED";
        else if (cars.stream().anyMatch(c -> "ACTIVE".equals(c.getStatus()))) verdict = "RESIDENT";
        else if (!activePermits.isEmpty() || !activePasses.isEmpty()) verdict = "AUTHORIZED_VISITOR";
        else verdict = "UNKNOWN";
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("plate", p);
        res.put("verdict", verdict);
        res.put("vehicles", cars);
        res.put("permits", activePermits);
        res.put("visitorPasses", activePasses);
        res.put("violations", history);
        res.put("similar", cars.isEmpty() && p.length() >= 3
                ? vehicles.findByCommunityIdAndPlateStartingWith(cid, p.substring(0, 3)) : List.of());
        return res;
    }

    /**
     * Plate read from a guard's phone or a licence-plate-recognition camera / gate controller.
     * Records the entry and returns OPEN or DENY so the controller can raise the barrier.
     */
    @PostMapping("/gate/plate-event")
    @Transactional
    public Map<String, Object> plateEvent(@RequestBody PlateEvent ev) {
        CurrentUser.requireStaff();
        Map<String, Object> info = lookup(ev.plate());
        String verdict = (String) info.get("verdict");
        boolean allow = "RESIDENT".equals(verdict) || "AUTHORIZED_VISITOR".equals(verdict);
        @SuppressWarnings("unchecked")
        List<Vehicle> cars = (List<Vehicle>) info.get("vehicles");
        Long vehicleId = cars.isEmpty() ? null : cars.get(0).getId();
        Long unitId = cars.isEmpty() ? null : cars.get(0).getUnitId();
        GateLog l = log(ev.direction() == null ? "IN" : ev.direction(), (String) info.get("plate"), ev.plateState(), null, null,
                vehicleId, unitId, ev.method() == null ? "PLATE" : ev.method(),
                ev.gateName() == null ? "Main gate" : ev.gateName(), allow, verdict);
        if (!allow && "IN".equals(l.getDirection())) {
            webhooks.publish(CurrentUser.communityId(), "vehicle.denied", Map.of("plate", l.getPlate(), "verdict", verdict));
            notify.broadcast(CurrentUser.communityId(), "gate.denied", Map.of("plate", l.getPlate(), "verdict", verdict));
        }
        return Map.of("action", allow ? "OPEN" : "DENY", "verdict", verdict, "log", l);
    }

    /** Parking dashboard numbers for the vehicles screen. */
    @GetMapping("/parking/summary")
    @Transactional(readOnly = true)
    public Map<String, Object> parkingSummary() {
        CurrentUser.requireStaff();
        Long cid = CurrentUser.communityId();
        return Map.of(
                "registeredVehicles", vehicles.countByCommunityId(cid),
                "activeVisitorPermits", permits.countByCommunityIdAndStatus(cid, "ACTIVE"),
                "openViolations", violations.countByCommunityIdAndStatus(cid, "OPEN"));
    }

    // ------------------------------------------------------------ helpers

    private VisitorPass byToken(String token) {
        String t = token.startsWith("CNPASS:") ? token.substring(7) : token;
        VisitorPass p = passes.findByToken(t).orElseThrow(() -> ApiException.notFound("Visitor pass"));
        if (!p.getCommunityId().equals(CurrentUser.communityId())) throw ApiException.notFound("Visitor pass");
        return p;
    }

    private boolean isValidNow(VisitorPass p) {
        return reason(p) == null;
    }

    private String reason(VisitorPass p) {
        LocalDateTime now = LocalDateTime.now();
        if ("REVOKED".equals(p.getStatus())) return "Pass was cancelled by the resident";
        if ("USED".equals(p.getStatus())) return "Pass already used";
        if ("EXPIRED".equals(p.getStatus())) return "Pass expired";
        if (p.getValidFrom() != null && now.isBefore(p.getValidFrom().minusMinutes(30))) return "Pass not valid until " + p.getValidFrom();
        if (!"PERMANENT".equals(p.getType()) && p.getValidTo() != null && now.isAfter(p.getValidTo())) return "Pass expired";
        if ("RECURRING".equals(p.getType()) && p.getRecurringDays() != null && !p.getRecurringDays().isBlank()) {
            String today = now.getDayOfWeek().name().substring(0, 3);
            if (!p.getRecurringDays().toUpperCase().contains(today)) return "Not valid on " + now.getDayOfWeek();
        }
        return null;
    }

    private GateLog log(String dir, String plate, String state, String person, Long passId, Long vehicleId, Long unitId,
                        String method, String gate, boolean allowed, String note) {
        GateLog l = new GateLog();
        l.setCommunityId(CurrentUser.communityId());
        l.setDirection(dir);
        l.setPlate(plate);
        l.setPlateState(state);
        l.setPersonName(person);
        l.setVisitorPassId(passId);
        l.setVehicleId(vehicleId);
        l.setUnitId(unitId);
        l.setMethod(method);
        l.setGateName(gate);
        l.setGuardUserId(CurrentUser.id());
        l.setAllowed(allowed);
        l.setNote(note);
        return logs.save(l);
    }
}
