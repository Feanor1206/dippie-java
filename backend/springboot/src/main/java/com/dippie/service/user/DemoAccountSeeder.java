package com.dippie.service.user;

import com.dippie.model.user.Role;
import com.dippie.model.user.User;
import com.dippie.repository.user.UserRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

// tạo sẵn tài khoản admin với user mẫu cho môi trường demo/test
// @Order(10) để chạy trước DemoHistorySeeder (@Order(20)), khóa profile không bao giờ chạy cùng mysql/prod
@Component
@Order(10)
@Profile("(demo | test) & !mysql & !prod")
@ConditionalOnProperty(name = "dippie.seed-demo-data", havingValue = "true")
public class DemoAccountSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoAccountSeeder.class);
    public static final String DEMO_USERNAME = "user";
    public static final String DEMO_EMAIL = "user@dippie.com";
    public static final String DEMO_PASSWORD = "password123";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final String serverAddress;

    public DemoAccountSeeder(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            Clock clock,
            @Value("${server.address:127.0.0.1}") String serverAddress
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        this.serverAddress = serverAddress;
    }

    // chỉ chèn 2 tài khoản mẫu nếu dưới DB chưa có sẵn
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        LocalDateTime now = LocalDateTime.now(clock);
        if (!userRepository.existsByUsername("admin")) {
            userRepository.save(new User(
                    "admin",
                    "admin@dippie.com",
                    passwordEncoder.encode(DEMO_PASSWORD),
                    "System Administrator",
                    Role.ROLE_ADMIN,
                    now
            ));
        }
        if (!userRepository.existsByUsername(DEMO_USERNAME)) {
            userRepository.save(new User(
                    DEMO_USERNAME,
                    DEMO_EMAIL,
                    passwordEncoder.encode(DEMO_PASSWORD),
                    "Standard User",
                    Role.ROLE_USER,
                    now
            ));
        }
        if ("127.0.0.1".equals(serverAddress) || "::1".equals(serverAddress)) {
            log.info("Tài khoản demo đã sẵn sàng.");
        } else {
            log.warn("Tài khoản demo đang bật trên địa chỉ ngoài loopback ({}).", serverAddress);
        }
    }
}
