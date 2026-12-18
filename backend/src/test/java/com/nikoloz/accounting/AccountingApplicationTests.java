package com.nikoloz.accounting;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest                            // start the whole app, like spring-boot:run
@Import(TestcontainersConfiguration.class) // ...but with a throwaway Postgres
@ActiveProfiles("test")                    // ...and application-test.properties
class AccountingApplicationTests {

	@Test
	void contextLoads() {
		// Empty on purpose: the test passes if the app STARTS (Flyway runs,
		// Hibernate validation passes, all beans wire up).
	}

}
