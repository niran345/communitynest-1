package com.communitynest.visitors;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/gate-logs")
public class GateLogController extends CommunityCrudController<GateLog> {


    public GateLogController(GateLogRepository repo) {
        super(repo, "GateLog");
    }

    @Override
    protected boolean staffOnlyRead() {
        return true;
    }
}
