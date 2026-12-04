package com.communitynest.visitors;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Every entry and exit at the gate: visitors, residents' vehicles, deliveries. */
@Entity
@Table(name = "gate_logs", indexes = {
        @Index(name = "ix_gate_logs_communityid", columnList = "communityId"),
        @Index(name = "ix_gate_logs_plate", columnList = "plate"),
        @Index(name = "ix_gate_logs_createdat", columnList = "createdAt")
})
@Getter
@Setter
public class GateLog extends CommunityEntity {

    /** IN or OUT */
    @Column(length = 3)
    private String direction = "IN";
    @Column(length = 12)
    private String plate;
    @Column(length = 2)
    private String plateState;
    @Column(length = 120)
    private String personName;
    private Long visitorPassId;
    private Long vehicleId;
    private Long unitId;
    /** QR, PLATE, MANUAL, LPR (licence-plate camera), RESIDENT_APP */
    @Column(length = 12)
    private String method = "MANUAL";
    @Column(length = 60)
    private String gateName = "Main gate";
    private Long guardUserId;
    private boolean allowed = true;
    @Column(length = 500)
    private String note;
}
