package com.communitynest.inspections;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/inspections")
public class InspectionController extends CommunityCrudController<Inspection> {


    public InspectionController(InspectionRepository repo) {
        super(repo, "Inspection");
    }

    @Override
    protected boolean residentsSeeOnlyOwn() {
        return true;
    }

    @Override
    protected String residentFilterField() {
        return "unitId";
    }
}
