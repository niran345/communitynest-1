package com.communitynest.notify;

import com.communitynest.common.CommunityEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/** In-app notification shown in the bell menu on web, mobile and desktop. */
@Entity
@Table(name = "notifications", indexes = @Index(name = "ix_notif_user", columnList = "userId,readFlag"))
@Getter
@Setter
public class Notification extends CommunityEntity {
    private Long userId;
    @Column(length = 160)
    private String title;
    @Column(length = 1000)
    private String body;
    /** Module key the notification links to, e.g. "requests", "vehicles". */
    @Column(length = 40)
    private String link;
    private boolean readFlag = false;
}
