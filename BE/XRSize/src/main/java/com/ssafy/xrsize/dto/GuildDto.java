package com.ssafy.xrsize.dto;

import com.ssafy.xrsize.entity.Guild;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

public class GuildDto {
    
    @Getter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Request {
        private String name;
        private String description;
        private Integer currentMembers;
        
        public Guild toEntity() {
            return Guild.builder()
                    .name(name)
                    .description(description)
                    .currentMembers(currentMembers)
                    .build();
        }
    }
    
    @Getter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Response {
        private Integer id;
        private String name;
        private String description;
        private Integer currentMembers;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
        
        public static Response from(Guild guild) {
            return Response.builder()
                    .id(guild.getId())
                    .name(guild.getName())
                    .description(guild.getDescription())
                    .currentMembers(guild.getCurrentMembers())
                    .createdAt(guild.getCreatedAt())
                    .updatedAt(guild.getUpdatedAt())
                    .build();
        }
    }
} 
