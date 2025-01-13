package com.ssafy.xrsize.aop;

import lombok.RequiredArgsConstructor;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Arrays;

@Aspect
@Component
@RequiredArgsConstructor
public class LoggingAspect {

    private static final Logger logger = LoggerFactory.getLogger(LoggingAspect.class); ;

    @Pointcut("within(com.ssafy.xrsize.controller..*)")
    public void controllerPointcut() {}

    @Pointcut("within(com.ssafy.xrsize.service..*)")
    public void servicePointcut() {}

    @Before("controllerPointcut()")
    public void logController(JoinPoint joinPoint) {
        logger.info("===== Controller: {} =====", joinPoint.getSignature());
        logger.info("Arguments: {}", Arrays.toString(joinPoint.getArgs()));
    }

    @Before("servicePointcut()")
    public void logService(JoinPoint joinPoint) {
        logger.debug("===== Service: {} =====", joinPoint.getSignature());
        logger.debug("Arguments: {}", Arrays.toString(joinPoint.getArgs()));
    }

    // 성능 측정 및 결과 로깅 (Controller & Service 공통)
    @Around("controllerPointcut() || servicePointcut()")
    public Object measureExecutionTime(ProceedingJoinPoint joinPoint) throws Throwable {
        long startTime = System.currentTimeMillis();

        Object result;
        try {
            result = joinPoint.proceed(); // 실제 메서드 실행
        } catch (Throwable ex) {
            logger.error("Exception in {}: {}", joinPoint.getSignature(), ex.getMessage());
            throw ex;
        }

        long endTime = System.currentTimeMillis();
        long executionTime = endTime - startTime;

        logger.info("===== Execution Time: {}.{}() executed in {} ms =====",
                joinPoint.getSignature().getDeclaringTypeName(),
                joinPoint.getSignature().getName(),
                executionTime);

        return result;
    }

    // 특정 메서드 실행 후 결과 로깅
    @AfterReturning(pointcut = "controllerPointcut() || servicePointcut()", returning = "result")
    public void logAfterReturning(JoinPoint joinPoint, Object result) {
        logger.info("===== After Returning: {} =====", joinPoint.getSignature());
        logger.info("Result: {}", result);
    }
}
