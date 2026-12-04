package com.communitynest.announcements;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Board / management announcement, delivered in-app, by push, email and (for emergencies) SMS. */
@Entity
@Table(name = "announcements", indexes = {
        @Index(name = "ix_announcements_communityid", columnList = "communityId")
})
@Getter
@Setter
public class Announcement extends CommunityEntity {

    @NotBlank
    @Column(length = 160)
    private String title;
    @Column(length = 8000)
    private String body;
    /** NORMAL, IMPORTANT, EMERGENCY (emergency also sends SMS + email to everyone) */
    @Column(length = 10)
    private String priority = "NORMAL";
    /** ALL, OWNERS, TENANTS, STAFF, BUILDING */
    @Column(length = 10)
    private String audience = "ALL";
    @Column(length = 60)
    private String building;
    private boolean pinned = false;
    private LocalDateTime expiresAt;
    private Long authorUserId;
    private String attachmentKey;
}
