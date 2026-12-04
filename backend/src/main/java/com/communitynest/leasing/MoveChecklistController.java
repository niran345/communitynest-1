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
@RequestMapping("/api/move-checklists")
public class MoveChecklistController extends CommunityCrudController<MoveChecklist> {


    public MoveChecklistController(MoveChecklistRepository repo) {
        super(repo, "MoveChecklist");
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
