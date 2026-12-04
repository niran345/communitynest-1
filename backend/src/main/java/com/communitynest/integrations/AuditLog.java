package com.communitynest.integrations;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Who changed what and when — for audit-ready records. */
@Entity
@Table(name = "audit_logs", indexes = {
        @Index(name = "ix_audit_logs_communityid", columnList = "communityId"),
        @Index(name = "ix_audit_logs_createdat", columnList = "createdAt")
})
@Getter
@Setter
public class AuditLog extends CommunityEntity {

    private Long userId;
    @Column(length = 180)
    private String userEmail;
    /** CREATE, UPDATE, DELETE, PAYMENT, LOGIN, EXPORT */
    @Column(length = 10)
    private String action;
    @Column(length = 120)
    private String resource;
    @Column(length = 60)
    private String resourceId;
    @Column(length = 60)
    private String ip;
}
