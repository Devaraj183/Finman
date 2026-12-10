package com.finman.controllers;

import com.finman.models.Goal;
import com.finman.models.User;
import com.finman.repositories.GoalRepository;
import com.finman.repositories.UserRepository;
import com.finman.security.UserDetailsImpl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/goals")
public class GoalController {

    private final GoalRepository goalRepository;
    private final UserRepository userRepository;

    public GoalController(GoalRepository goalRepository, UserRepository userRepository) {
        this.goalRepository = goalRepository;
        this.userRepository = userRepository;
    }

    private User getCurrentUser() {
        UserDetailsImpl userDetails = (UserDetailsImpl) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userRepository.findById(userDetails.getId()).orElseThrow(() -> new RuntimeException("Error: User is not found."));
    }

    @GetMapping("/")
    public ResponseEntity<List<Goal>> getGoals() {
        List<Goal> goals = goalRepository.findByUserId(getCurrentUser().getId());
        return ResponseEntity.ok(goals);
    }

    @PostMapping("/")
    public ResponseEntity<?> createGoal(@RequestBody Map<String, Object> req) {
        Goal goal = new Goal();
        goal.setName((String) req.get("name"));
        goal.setTargetAmount(Double.valueOf(req.get("targetAmount").toString()));
        goal.setCurrentAmount(Double.valueOf(req.get("currentAmount").toString()));
        goal.setCategory((String) req.get("category"));
        goal.setDeadline(LocalDateTime.now().plusMonths(12)); // Placeholder deadline logic
        goal.setUser(getCurrentUser());
        
        goalRepository.save(goal);
        return ResponseEntity.ok(goal);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteGoal(@PathVariable Long id) {
        Goal goal = goalRepository.findById(id).orElseThrow(() -> new RuntimeException("Goal not found"));
        if (!goal.getUser().getId().equals(getCurrentUser().getId())) {
            return ResponseEntity.badRequest().body("Error: Unauthorized");
        }
        goalRepository.delete(goal);
        return ResponseEntity.ok("Goal deleted successfully");
    }
}
