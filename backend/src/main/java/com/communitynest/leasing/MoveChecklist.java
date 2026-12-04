package com.communitynest.leasing;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Move-in / move-out checklist (keys, meter readings, walkthrough items, signatures). */
@Entity
@Table(name = "move_checklists", indexes = {
        @Index(name = "ix_move_checklists_communityid", columnList = "communityId"),
        @Index(name = "ix_move_checklists_unitid", columnList = "unitId")
})
@Getter
@Setter
public class MoveChecklist extends CommunityEntity {

    @NotNull
    private Long unitId;
    private Long leaseId;
    /** MOVE_IN or MOVE_OUT */
    @Column(length = 10)
    private String type = "MOVE_IN";
    /** JSON array: [{"label":"Keys handed over","done":true,"note":""}] */
    @Column(length = 20000)
    private String itemsJson = "[]";
    private LocalDate scheduledDate;
    private Instant completedAt;
    @Column(length = 120)
    private String tenantSignature;
    @Column(length = 120)
    private String staffSignature;
    @Column(length = 2000)
    private String notes;
}
