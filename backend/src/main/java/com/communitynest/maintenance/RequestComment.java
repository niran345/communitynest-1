package com.communitynest.maintenance;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Update / comment on a maintenance request (internal notes are hidden from residents). */
@Entity
@Table(name = "request_comments", indexes = {
        @Index(name = "ix_request_comments_communityid", columnList = "communityId"),
        @Index(name = "ix_request_comments_requestid", columnList = "requestId")
})
@Getter
@Setter
public class RequestComment extends CommunityEntity {

    @NotNull
    private Long requestId;
    private Long authorUserId;
    @Column(length = 120)
    private String authorName;
    @NotBlank
    @Column(length = 2000)
    private String body;
    private String photoKey;
    private boolean internalNote = false;
}
