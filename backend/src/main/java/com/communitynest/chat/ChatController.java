package com.communitynest.chat;

import com.communitynest.auth.CurrentUser;
import com.communitynest.auth.UserRepository;
import com.communitynest.common.ApiException;
import com.communitynest.notify.NotificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

/**
 * In-app messaging: community-wide, board, staff and building channels, plus private
 * resident-to-office ("SUPPORT") and direct conversations. New messages are pushed live over
 * WebSocket on /topic/chat.{channelId}.
 */
@RestController
@RequestMapping("/api/chat")
public class ChatController {

    public record NewChannel(@NotBlank String name, String type, String building, List<Long> memberIds) {}

    public record NewMessage(String body, String attachmentKey) {}

    private final ChatChannelRepository channels;
    private final ChatMessageRepository messages;
    private final UserRepository users;
    private final SimpMessagingTemplate ws;
    private final NotificationService notify;

    public ChatController(ChatChannelRepository channels, ChatMessageRepository messages, UserRepository users,
                          SimpMessagingTemplate ws, NotificationService notify) {
        this.channels = channels;
        this.messages = messages;
        this.users = users;
        this.ws = ws;
        this.notify = notify;
    }

    @GetMapping("/channels")
    public List<ChatChannel> myChannels() {
        return channels.findAllByCommunityId(CurrentUser.communityId()).stream()
                .filter(c -> !c.isArchived() && canAccess(c))
                .sorted(Comparator.comparing((ChatChannel c) -> c.getLastMessageAt() == null ? Instant.EPOCH : c.getLastMessageAt()).reversed())
                .toList();
    }

    @PostMapping("/channels")
    @Transactional
    public ChatChannel create(@Valid @RequestBody NewChannel req) {
        String type = req.type() == null ? "DIRECT" : req.type();
        if (!List.of("DIRECT", "SUPPORT").contains(type)) CurrentUser.requireStaff();
        ChatChannel c = new ChatChannel();
        c.setCommunityId(CurrentUser.communityId());
        c.setName(req.name());
        c.setType(type);
        c.setBuilding(req.building());
        if (List.of("DIRECT", "SUPPORT").contains(type)) {
            Set<Long> members = new LinkedHashSet<>();
            members.add(CurrentUser.id());
            if (req.memberIds() != null) members.addAll(req.memberIds());
            c.setMemberIds(String.join(",", members.stream().map(String::valueOf).toList()));
        }
        return channels.save(c);
    }

    @GetMapping("/channels/{id}/messages")
    public List<ChatMessage> history(@PathVariable Long id, @RequestParam(required = false) Long before) {
        ChatChannel c = find(id);
        List<ChatMessage> list = new ArrayList<>(before == null
                ? messages.findByChannelIdOrderByIdDesc(c.getId(), PageRequest.of(0, 50))
                : messages.findByChannelIdAndIdLessThanOrderByIdDesc(c.getId(), before, PageRequest.of(0, 50)));
        Collections.reverse(list);
        return list;
    }

    @PostMapping("/channels/{id}/messages")
    @Transactional
    public ChatMessage send(@PathVariable Long id, @RequestBody NewMessage req) {
        ChatChannel c = find(id);
        if ((req.body() == null || req.body().isBlank()) && req.attachmentKey() == null) throw ApiException.badRequest("Empty message");
        if ("COMMUNITY".equals(c.getType()) && !CurrentUser.isStaff() && c.getName().toLowerCase().contains("announce")) {
            throw ApiException.forbidden();
        }
        ChatMessage m = new ChatMessage();
        m.setCommunityId(c.getCommunityId());
        m.setChannelId(c.getId());
        m.setSenderUserId(CurrentUser.id());
        m.setSenderName(users.findById(CurrentUser.id()).map(u -> u.fullName()).orElse("Member"));
        m.setBody(req.body());
        m.setAttachmentKey(req.attachmentKey());
        messages.save(m);
        c.setLastMessageAt(Instant.now());
        ws.convertAndSend("/topic/chat." + c.getId(), m);
        if (c.getMemberIds() != null) {
            for (String uid : c.getMemberIds().split(",")) {
                Long target = Long.valueOf(uid.trim());
                if (!target.equals(CurrentUser.id())) {
                    notify.toUser(c.getCommunityId(), target, "💬 " + m.getSenderName(),
                            req.body() == null ? "Sent an attachment" : req.body(), "chat");
                }
            }
        }
        return m;
    }

    private boolean canAccess(ChatChannel c) {
        var role = CurrentUser.role();
        return switch (c.getType()) {
            case "BOARD" -> role.isAdmin();
            case "STAFF" -> role.isStaff();
            case "DIRECT", "SUPPORT" -> c.getMemberIds() != null
                    && Arrays.asList(c.getMemberIds().split(",")).contains(String.valueOf(CurrentUser.id()))
                    || ("SUPPORT".equals(c.getType()) && role.isStaff());
            default -> true;
        };
    }

    private ChatChannel find(Long id) {
        ChatChannel c = channels.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Channel"));
        if (!canAccess(c)) throw ApiException.forbidden();
        return c;
    }
}
