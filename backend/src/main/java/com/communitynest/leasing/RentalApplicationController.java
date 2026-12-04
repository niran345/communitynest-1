package com.communitynest.leasing;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/applications")
public class RentalApplicationController extends CommunityCrudController<RentalApplication> {


    public RentalApplicationController(RentalApplicationRepository repo) {
        super(repo, "RentalApplication");
    }

    @Override
    protected boolean residentsMayCreate() {
        return true;
    }

    @Override
    protected boolean residentsSeeOnlyOwn() {
        return true;
    }

    @Override
    protected String[] residentProtectedFields() {
        return new String[]{"screeningStatus", "screeningScore", "screeningProvider", "screeningReportKey", "decision", "decisionNotes"};
    }
}
