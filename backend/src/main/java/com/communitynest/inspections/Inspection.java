package com.communitynest.inspections;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Move-in, move-out, routine or compliance inspection with room-by-room condition log. */
@Entity
@Table(name = "inspections", indexes = {
        @Index(name = "ix_inspections_communityid", columnList = "communityId"),
        @Index(name = "ix_inspections_unitid", columnList = "unitId")
})
@Getter
@Setter
public class Inspection extends CommunityEntity {

    @NotNull
    private Long unitId;
    private Long leaseId;
    /** MOVE_IN, MOVE_OUT, ROUTINE, COMPLIANCE, SAFETY, ARCHITECTURAL */
    @Column(length = 15)
    private String type = "ROUTINE";
    private LocalDate inspectionDate;
    @Column(length = 120)
    private String inspectorName;
    /** JSON array: [{"area":"Kitchen","item":"Oven","condition":"GOOD","note":"","photoKey":""}] */
    @Column(length = 20000)
    private String itemsJson = "[]";
    /** EXCELLENT, GOOD, FAIR, POOR */
    @Column(length = 10)
    private String overallCondition;
    /** SCHEDULED, COMPLETED, FOLLOW_UP */
    @Column(length = 12)
    private String status = "SCHEDULED";
    @Column(length = 2000)
    private String notes;
    @Column(length = 2000)
    private String photoKeys;
    private String reportKey;
}
