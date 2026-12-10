package com.finman.controllers;

import com.finman.models.Transaction;
import com.finman.models.User;
import com.finman.repositories.TransactionRepository;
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
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;

    public TransactionController(TransactionRepository transactionRepository, UserRepository userRepository) {
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
    }

    private User getCurrentUser() {
        UserDetailsImpl userDetails = (UserDetailsImpl) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userRepository.findById(userDetails.getId()).orElseThrow(() -> new RuntimeException("Error: User is not found."));
    }

    @GetMapping("/")
    public ResponseEntity<List<Transaction>> getTransactions() {
        List<Transaction> transactions = transactionRepository.findByUserIdOrderByDateDesc(getCurrentUser().getId());
        return ResponseEntity.ok(transactions);
    }

    @PostMapping("/")
    public ResponseEntity<?> createTransaction(@RequestBody Map<String, Object> req) {
        Transaction transaction = new Transaction();
        transaction.setAmount(Double.valueOf(req.get("amount").toString()));
        transaction.setType((String) req.get("type"));
        transaction.setCategory((String) req.get("category"));
        transaction.setDescription((String) req.get("description"));
        transaction.setDate(LocalDateTime.now());
        transaction.setUser(getCurrentUser());
        
        transactionRepository.save(transaction);
        return ResponseEntity.ok(transaction);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteTransaction(@PathVariable Long id) {
        Transaction transaction = transactionRepository.findById(id).orElseThrow(() -> new RuntimeException("Transaction not found"));
        if (!transaction.getUser().getId().equals(getCurrentUser().getId())) {
            return ResponseEntity.badRequest().body("Error: Unauthorized");
        }
        transactionRepository.delete(transaction);
        return ResponseEntity.ok("Transaction deleted successfully");
    }
}
