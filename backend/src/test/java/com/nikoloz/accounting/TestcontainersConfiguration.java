package com.nikoloz.accounting;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

// A Spring config used only by tests. Any test that @Imports it gets a real Postgres.
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    @Bean
    @ServiceConnection   // Spring reads the container's random URL, user and password
                         // and uses them INSTEAD of spring.datasource.* from application.properties
    PostgreSQLContainer postgresContainer() {
        // Same major version as your docker-compose, so tests match the real database.
        return new PostgreSQLContainer(DockerImageName.parse("postgres:17"));
    }
}
