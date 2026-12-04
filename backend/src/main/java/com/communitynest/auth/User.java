package com.communitynest.auth;

import com.communitynest.common.CommunityEntity;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "users", indexes = {
        @Index(name = "ix_users_community", columnList = "communityId"),
        @Index(name = "ix_users_unit", columnList = "unitId")
}, uniqueConstraints = @UniqueConstraint(name = "ux_users_email", columnNames = "email"))
@Getter
@Setter
public class User extends CommunityEntity {

    @Column(nullable = false, length = 180)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false, length = 80)
    private String firstName;

    @Column(nullable = false, length = 80)
    private String lastName;

    @Column(length = 30)
    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role = Role.RESIDENT;

    /** OWNER, TENANT, FAMILY, OTHER — only for residents. */
    @Column(length = 20)
    private String residentType;

    private Long unitId;

    private boolean active = true;

    /** Resident chose to appear in the community directory. */
    private boolean directoryOptIn = true;

    private String avatarUrl;

    private boolean notifyEmail = true;
    private boolean notifySms = false;
    private boolean notifyPush = true;

    /** Device token from the mobile app (FCM on Android, APNs on iOS). */
    @JsonIgnore
    private String pushToken;

    /** ANDROID or IOS. */
    @JsonIgnore
    @Column(length = 10)
    private String pushPlatform;

    /** Amazon SNS endpoint created for the device token. */
    @JsonIgnore
    private String pushEndpointArn;

    private Instant lastLoginAt;

    public String fullName() {
        return firstName + " " + lastName;
    }
}
