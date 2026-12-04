package com.communitynest.announcements;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController extends CommunityCrudController<Announcement> {

    private final com.communitynest.notify.NotificationService notify;

    public AnnouncementController(AnnouncementRepository repo, com.communitynest.notify.NotificationService notify) {
        super(repo, "Announcement");
        this.notify = notify;
    }

    @Override
    protected void beforeCreate(Announcement a) {
        a.setAuthorUserId(CurrentUser.id());
    }

    @Override
    protected void afterCreate(Announcement a) {
        boolean urgent = "EMERGENCY".equals(a.getPriority());
        String body = a.getBody() == null ? "" : a.getBody();
        notify.toCommunity(a.getCommunityId(), (urgent ? "🚨 " : "📣 ") + a.getTitle(),
                body.length() > 240 ? body.substring(0, 240) + "…" : body, "announcements", urgent);
    }
}
