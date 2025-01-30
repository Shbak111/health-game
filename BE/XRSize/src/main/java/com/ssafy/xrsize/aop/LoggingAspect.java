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

    @Pointcut("execution(* com.ssafy.xrsize.controller.YourController.listenAccuracy(..))")
    public void excludeListenAccuracy() {}

    // ✅ 특정 메서드를 제외한 로그 설정
    @Before("(controllerPointcut() || servicePointcut()) && !excludeListenAccuracy()")
    public void logController(JoinPoint joinPoint) {
        logger.info("===== Controller: {} =====", joinPoint.getSignature());
        logger.info("Arguments: {}", Arrays.toString(joinPoint.getArgs()));
    }

    @Around("(controllerPointcut() || servicePointcut()) && !excludeListenAccuracy()")
    public Object measureExecutionTime(ProceedingJoinPoint joinPoint) throws Throwable {
        long startTime = System.currentTimeMillis();

        Object result;
        try {
            result = joinPoint.proceed();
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

    @AfterReturning(pointcut = "(controllerPointcut() || servicePointcut()) && !excludeListenAccuracy()", returning = "result")
    public void logAfterReturning(JoinPoint joinPoint, Object result) {
        logger.info("===== After Returning: {} =====", joinPoint.getSignature());
        logger.info("Result: {}", result);
    }
}
