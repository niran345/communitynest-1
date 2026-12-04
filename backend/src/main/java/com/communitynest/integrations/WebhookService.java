package com.communitynest.integrations;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.Map;

/**
 * Sends signed JSON events to subscribed URLs. This is how CommunityNest talks to
 * smart locks and gate controllers, Zapier / Make, e-signature tools or a custom ERP.
 *
 * Headers: X-CommunityNest-Event, X-CommunityNest-Signature (hex HMAC-SHA256 of the body using the secret).
 * Events: invoice.created, payment.received, visitor.checked_in, visitor.checked_out, vehicle.denied,
 *         reservation.booked, reservation.checked_in, reservation.checked_out, request.created,
 *         request.status_changed, lease.renewed, lease.signature_requested, violation.created
 */
@Service
public class WebhookService {

    private static final Logger log = LoggerFactory.getLogger(WebhookService.class);

    private final WebhookSubscriptionRepository subs;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public WebhookService(WebhookSubscriptionRepository subs, ObjectMapper json) {
        this.subs = subs;
        this.json = json;
    }

    @Async
    @Transactional
    public void publish(Long communityId, String event, Map<String, ?> data) {
        for (WebhookSubscription s : subs.findAllByCommunityId(communityId)) {
            if (!s.isActive() || !matches(s.getEvents(), event)) continue;
            try {
                String body = json.writeValueAsString(Map.of("event", event, "communityId", communityId,
                        "occurredAt", Instant.now().toString(), "data", data));
                HttpRequest req = HttpRequest.newBuilder(URI.create(s.getUrl()))
                        .timeout(Duration.ofSeconds(10))
                        .header("Content-Type", "application/json")
                        .header("X-CommunityNest-Event", event)
                        .header("X-CommunityNest-Signature", sign(s.getSecret(), body))
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();
                HttpResponse<Void> res = http.send(req, HttpResponse.BodyHandlers.discarding());
                s.setLastStatus(res.statusCode());
            } catch (Exception e) {
                log.warn("Webhook {} -> {} failed: {}", event, s.getUrl(), e.getMessage());
                s.setLastStatus(0);
            }
            s.setLastDeliveredAt(Instant.now());
            subs.save(s);
        }
    }

    private static boolean matches(String events, String event) {
        if (events == null || events.isBlank() || events.trim().equals("*")) return true;
        return Arrays.stream(events.split(",")).map(String::trim)
                .anyMatch(e -> e.equals(event) || (e.endsWith(".*") && event.startsWith(e.substring(0, e.length() - 1))));
    }

    public static String sign(String secret, String body) throws Exception {
        if (secret == null || secret.isBlank()) return "";
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
    }
}
