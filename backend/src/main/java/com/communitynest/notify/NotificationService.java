package com.communitynest.notify;

import com.communitynest.auth.Role;
import com.communitynest.auth.User;
import com.communitynest.auth.UserRepository;
import com.communitynest.config.AppProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.ses.SesClient;
import software.amazon.awssdk.services.sns.SnsClient;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Fans a message out to every channel a person has switched on:
 * in-app (always) + live WebSocket badge, mobile push (Amazon SNS -> FCM / APNs),
 * email (Amazon SES) and SMS (Amazon SNS).
 * AWS channels are skipped silently when not configured, so the app also runs fully offline on a laptop.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository repo;
    private final UserRepository users;
    private final SimpMessagingTemplate ws;
    private final AppProperties props;
    private final ObjectMapper json;
    private SesClient ses;
    private SnsClient sns;

    public NotificationService(NotificationRepository repo, UserRepository users, SimpMessagingTemplate ws,
                               AppProperties props, ObjectMapper json) {
        this.repo = repo;
        this.users = users;
        this.ws = ws;
        this.props = props;
        this.json = json;
        Region region = Region.of(props.aws().region());
        if (notBlank(props.aws().sesFrom())) {
            this.ses = SesClient.builder().region(region).build();
        }
        if (props.aws().snsEnabled()) {
            this.sns = SnsClient.builder().region(region).build();
        }
    }

    @Async
    @Transactional
    public void toUser(Long communityId, Long userId, String title, String body, String link) {
        if (userId == null) return;
        users.findById(userId).ifPresent(u -> deliver(communityId, List.of(u), title, body, link, false));
    }

    @Async
    @Transactional
    public void toCommunity(Long communityId, String title, String body, String link, boolean urgent) {
        deliver(communityId, users.findByCommunityIdAndActiveTrue(communityId), title, body, link, urgent);
    }

    @Async
    @Transactional
    public void toRoles(Long communityId, List<Role> roles, String title, String body, String link) {
        deliver(communityId, users.findByCommunityIdAndRoleIn(communityId, roles), title, body, link, false);
    }

    @Async
    @Transactional
    public void toUnit(Long communityId, Long unitId, String title, String body, String link) {
        if (unitId == null) return;
        deliver(communityId, users.findByCommunityIdAndUnitId(communityId, unitId), title, body, link, false);
    }

    /** Live event for everyone currently connected (dashboards refresh, gate alerts...). */
    public void broadcast(Long communityId, String type, Object payload) {
        ws.convertAndSend("/topic/community." + communityId, Map.of("type", type, "payload", payload));
    }

    private void deliver(Long communityId, Collection<User> recipients, String title, String body,
                         String link, boolean urgent) {
        List<Notification> batch = new ArrayList<>();
        for (User u : recipients) {
            if (!u.isActive()) continue;
            Notification n = new Notification();
            n.setCommunityId(communityId);
            n.setUserId(u.getId());
            n.setTitle(title);
            n.setBody(body);
            n.setLink(link);
            batch.add(n);
            if (u.isNotifyPush()) sendPush(u, title, body, link);
            if (u.isNotifyEmail() || urgent) sendEmail(u.getEmail(), title, body);
            if ((u.isNotifySms() || urgent) && notBlank(u.getPhone())) sendSms(u.getPhone(), title + ": " + body);
        }
        repo.saveAll(batch);
        for (Notification n : batch) {
            ws.convertAndSendToUser(String.valueOf(n.getUserId()), "/queue/notifications", n);
        }
    }

    private void sendEmail(String to, String subject, String text) {
        if (ses == null) return;
        try {
            ses.sendEmail(b -> b.source(props.aws().sesFrom())
                    .destination(d -> d.toAddresses(to))
                    .message(m -> m.subject(s -> s.data(subject))
                            .body(bb -> bb.text(t -> t.data(text + "\n\n— " + props.name())))));
        } catch (Exception e) {
            log.warn("Email to {} failed: {}", to, e.getMessage());
        }
    }

    private void sendSms(String phone, String text) {
        if (sns == null) return;
        try {
            sns.publish(b -> b.phoneNumber(phone).message(text.length() > 300 ? text.substring(0, 300) : text));
        } catch (Exception e) {
            log.warn("SMS to {} failed: {}", phone, e.getMessage());
        }
    }

    /** Mobile push through an SNS platform application (FCM for Android, APNs for iOS). */
    private void sendPush(User u, String title, String body, String link) {
        if (sns == null || !notBlank(u.getPushToken())) return;
        String appArn = "IOS".equals(u.getPushPlatform()) ? props.aws().snsIosAppArn() : props.aws().snsAndroidAppArn();
        if (!notBlank(appArn)) return;
        try {
            if (!notBlank(u.getPushEndpointArn())) {
                String arn = sns.createPlatformEndpoint(b -> b.platformApplicationArn(appArn).token(u.getPushToken()))
                        .endpointArn();
                u.setPushEndpointArn(arn);
                users.save(u);
            }
            String message;
            if ("IOS".equals(u.getPushPlatform())) {
                String aps = json.writeValueAsString(Map.of("aps", Map.of("alert", Map.of("title", title, "body", body),
                        "sound", "default"), "link", link == null ? "" : link));
                message = json.writeValueAsString(Map.of("default", body, "APNS", aps, "APNS_SANDBOX", aps));
            } else {
                String gcm = json.writeValueAsString(Map.of("notification", Map.of("title", title, "body", body),
                        "data", Map.of("link", link == null ? "" : link)));
                message = json.writeValueAsString(Map.of("default", body, "GCM", gcm));
            }
            String endpoint = u.getPushEndpointArn();
            sns.publish(b -> b.targetArn(endpoint).messageStructure("json").message(message));
        } catch (Exception e) {
            log.warn("Push to user {} failed: {}", u.getId(), e.getMessage());
            u.setPushEndpointArn(null); // token probably rotated; recreate next time
        }
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
