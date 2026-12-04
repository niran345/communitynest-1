package com.communitynest.events;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Community event with RSVPs (pool party, board meeting, garage sale). */
@Entity
@Table(name = "community_events", indexes = {
        @Index(name = "ix_community_events_communityid", columnList = "communityId")
})
@Getter
@Setter
public class CommunityEvent extends CommunityEntity {

    @NotBlank
    @Column(length = 160)
    private String title;
    @Column(length = 4000)
    private String description;
    @Column(length = 160)
    private String location;
    @NotNull
    private LocalDateTime startsAt;
    private LocalDateTime endsAt;
    /** SOCIAL, MEETING, BOARD_MEETING, MAINTENANCE, HOLIDAY, CLASS, OTHER */
    @Column(length = 15)
    private String category = "SOCIAL";
    private int capacity = 0;
    private boolean rsvpRequired = false;
    /** Online meeting link (Zoom / Teams / Meet) for hybrid board meetings. */
    private String meetingUrl;
    private String imageKey;
}
