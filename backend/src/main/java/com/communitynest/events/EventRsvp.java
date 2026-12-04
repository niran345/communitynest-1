package com.communitynest.events;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

@Entity
@Table(name = "event_rsvps", indexes = {
        @Index(name = "ix_event_rsvps_communityid", columnList = "communityId"),
        @Index(name = "ix_event_rsvps_eventid", columnList = "eventId")
})
@Getter
@Setter
public class EventRsvp extends CommunityEntity implements Owned {

    @NotNull
    private Long eventId;
    private int guests = 1;
    /** GOING, MAYBE, NOT_GOING */
    @Column(length = 10)
    private String status = "GOING";

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
