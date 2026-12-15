package com.nikoloz.accounting.account;

import com.nikoloz.accounting.auth.User;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
public class AccountSeeder {

    private record ChartEntry(String code, String nameEn, String nameKa,
                              AccountType type, String parentCode) {

    }

    private final AccountRepository accountRepository;
    private final List<ChartEntry> chart;

    public AccountSeeder(AccountRepository accountRepository, ObjectMapper objectMapper) {
        this.accountRepository = accountRepository;
        this.chart = loadChart(objectMapper);
    }

    public static List<ChartEntry> loadChart(ObjectMapper objectMapper){
        try (InputStream in = new ClassPathResource("chart-of-accounts-ge.json").getInputStream()){
            return List.of(objectMapper.readValue(in, ChartEntry[].class));
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read chart-of-accounts-ge.json", e);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void seed(User owner){
        Map<String, Account> byCode = new HashMap<>();
        for (ChartEntry entry : chart) {
            Account account = new Account(owner, entry.code(), entry.nameEn(),
                    entry.nameKa(), entry.type(), true);
            byCode.put(entry.code(), account);
        }
        accountRepository.saveAll(byCode.values());

        for (ChartEntry entry : chart) {
            if(entry.parentCode() == null) {
                continue;
            }
            Account parent = byCode.get(entry.parentCode());
            if(parent == null){
                throw new IllegalStateException(
                        "Unknown parentCode " + entry.parentCode() + " for account " + entry.code());
            }
            byCode.get(entry.code()).setParent(parent);
        }
    }
}
