package com.communitynest.documents;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/documents")
public class DocumentController extends CommunityCrudController<Document> {


    public DocumentController(DocumentRepository repo) {
        super(repo, "Document");
    }

    /** Residents see community-wide documents and documents for their own unit only. */
    @Override
    protected Specification<Document> extraFilter() {
        if (CurrentUser.isStaff()) return null;
        Long unit = CurrentUser.get().unitId();
        return (root, q, cb) -> cb.or(cb.equal(root.get("visibility"), "ALL"),
                cb.and(cb.equal(root.get("visibility"), "UNIT"), unit == null ? cb.disjunction() : cb.equal(root.get("unitId"), unit)));
    }

    @Override
    protected boolean canRead(Document d) {
        if (CurrentUser.isStaff() || "ALL".equals(d.getVisibility())) return true;
        return "UNIT".equals(d.getVisibility()) && d.getUnitId() != null && d.getUnitId().equals(CurrentUser.get().unitId());
    }
}
