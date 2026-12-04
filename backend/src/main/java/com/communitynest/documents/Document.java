package com.communitynest.documents;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Stored file: leases, notices, governing documents, minutes, compliance and insurance records. */
@Entity
@Table(name = "documents", indexes = {
        @Index(name = "ix_documents_communityid", columnList = "communityId"),
        @Index(name = "ix_documents_category", columnList = "category"),
        @Index(name = "ix_documents_unitid", columnList = "unitId")
})
@Getter
@Setter
public class Document extends CommunityEntity {

    @NotBlank
    @Column(length = 200)
    private String title;
    /** LEASE, NOTICE, COMPLIANCE, GOVERNING, MINUTES, FINANCIAL, INSPECTION, INSURANCE, FORM, OTHER */
    @Column(length = 15)
    private String category = "OTHER";
    @NotBlank
    private String fileKey;
    @Column(length = 200)
    private String fileName;
    @Column(length = 100)
    private String contentType;
    private long sizeBytes;
    /** ALL (every resident), STAFF (team only), UNIT (one unit) */
    @Column(length = 6)
    private String visibility = "ALL";
    private Long unitId;
    private LocalDate expiresOn;
    @Column(length = 500)
    private String description;
}
