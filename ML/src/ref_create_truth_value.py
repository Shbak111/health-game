import mediapipe as mp
import cv2
import numpy as np
import json
from datetime import datetime
import os

# 절대 경로 설정
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 각 운동별 참조 GIF 경로 설정
reference_gifs = {
   "BURPEE": [
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/burpee_10.gif")

   ],
   "DEADLIFT": [
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/deadlift_10.gif")
   ],
   "JUMPING_JACK": [
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jumping_jack_10.gif")
   ],
   "JUMP_SQUAT": [
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/jump_squat_10.gif")
   ],
   "KNEE_UP": [
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/knee_up_10.gif")
   ],
   "LUNGE": [
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/lunge_10.gif")
   ],
   "MOUNTAIN_CLIMBER": [
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/mountain_climber_10.gif")
   ],
   "PLANK": [
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/plank_10.gif")
   ],
   "PUSH_UP": [
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/pushup_10.gif")
   ],
   "SQUAT": [
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_1.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_2.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_3.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_4.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_5.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_6.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_7.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_8.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_9.gif"),
       os.path.join(BASE_DIR, "data/gifs/refactored/squat_10.gif")
   ]
}

# 운동별 키포인트 및 각도 정의
EXERCISE_KEYPOINTS = {
   'BURPEE': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'JUMP_SQUAT': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'JUMPING_JACK': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('shoulder_angle', ('LEFT_ELBOW', 'LEFT_SHOULDER', 'RIGHT_SHOULDER')),
           ('hip_spread', ('LEFT_KNEE', 'LEFT_HIP', 'RIGHT_HIP')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'PUSH_UP': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('shoulder_alignment', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP'))
       ]
   },
   'DEADLIFT': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('back_angle', ('NOSE', 'LEFT_SHOULDER', 'LEFT_HIP'))
       ]
   },
   'KNEE_UP': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('knee_height', ('NOSE', 'LEFT_HIP', 'LEFT_KNEE')),
           ('standing_leg_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE'))
       ]
   },
   'PLANK': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('hip_alignment', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE'))
       ]
   },
   'SQUAT': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'LUNGE': {
       'keypoints': [
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',  # 31, 32
           'LEFT_SHOULDER', 'RIGHT_SHOULDER' # 11, 12
       ],
       'angles': [
           ('front_knee_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE')),
           ('back_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('hip_angle', ('RIGHT_SHOULDER', 'RIGHT_HIP', 'RIGHT_KNEE')), 
           ('stance_width', ('LEFT_ANKLE', 'RIGHT_HIP', 'RIGHT_ANKLE')),
           ('torso_angle', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'RIGHT_HIP'))
       ]
   },
   'MOUNTAIN_CLIMBER': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('plank_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('knee_drive', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('arm_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'))
       ]
   }
}

# Mediapipe 키포인트 인덱스 매핑
KEYPOINT_DICT = {
   'NOSE': 0,
   'LEFT_SHOULDER': 11, 'RIGHT_SHOULDER': 12,
   'LEFT_ELBOW': 13, 'RIGHT_ELBOW': 14,
   'LEFT_WRIST': 15, 'RIGHT_WRIST': 16,
   'LEFT_HIP': 23, 'RIGHT_HIP': 24,
   'LEFT_KNEE': 25, 'RIGHT_KNEE': 26,
   'LEFT_ANKLE': 27, 'RIGHT_ANKLE': 28,
   'LEFT_FOOT_INDEX': 31, 'RIGHT_FOOT_INDEX': 32
}
def calculate_angle(landmarks, p1_name, p2_name, p3_name):
   """세 점 사이의 각도 계산"""
   p1_idx = KEYPOINT_DICT[p1_name]
   p2_idx = KEYPOINT_DICT[p2_name]
   p3_idx = KEYPOINT_DICT[p3_name]
   
   p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
   p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
   p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
   
   radians = np.arctan2(p3[1]-p2[1], p3[0]-p2[0]) - np.arctan2(p1[1]-p2[1], p1[0]-p2[0])
   angle = np.abs(radians*180.0/np.pi)
   
   if angle > 180.0:
       angle = 360-angle
   
   return angle

def process_reference_gif(gif_path, exercise_type):
   """GIF에서 8개의 핵심 프레임 추출 및 각도 계산"""
   cap = cv2.VideoCapture(gif_path)
   if not cap.isOpened():
       print(f"Error: Could not open {gif_path}")
       return None
       
   frames = []
   while True:
       ret, frame = cap.read()
       if not ret:
           break
       frames.append(frame)
   
   cap.release()
   
   if not frames:
       print(f"Error: No frames found in {gif_path}")
       return None
       
   # 최소 8프레임이 필요
   if len(frames) < 8:
       print(f"Warning: {gif_path} has less than 8 frames. Duplicating last frame.")
       while len(frames) < 8:
           frames.append(frames[-1])
   
   # 8개의 균등한 간격의 프레임 선택
   total_frames = len(frames)
   selected_indices = [int(i * (total_frames-1)/7) for i in range(8)]  # 0부터 total_frames-1까지 8등분
   
   mp_pose = mp.solutions.pose
   pose = mp_pose.Pose(static_image_mode=True)
   
   phase_data = {}
   
   for i, frame_idx in enumerate(selected_indices):
       if frame_idx >= len(frames):
           print(f"Error: Invalid frame index {frame_idx} for {gif_path}")
           continue
           
       frame = frames[frame_idx]
       results = pose.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
       
       if not results.pose_landmarks:
           print(f"Warning: No pose detected in frame {i} of {gif_path}")
           continue
       
       angles = {}
       for angle_name, points in EXERCISE_KEYPOINTS[exercise_type]['angles']:
           angle = calculate_angle(results.pose_landmarks.landmark, *points)
           angles[angle_name] = angle
       
       phase_data[str(i+1)] = {
           "progress": (i * 14.3) if i < 7 else 100,
           "reference_angles": angles,
           "tolerance": {k: 15.0 for k in angles.keys()}  # 기본 허용 오차 15도
       }
   
   return phase_data

def create_exercise_database(reference_gifs):
   """전체 운동 데이터베이스 생성"""
   database = {
       "metadata": {
           "version": "1.0",
           "created_at": datetime.now().isoformat(),
           "updated_at": datetime.now().isoformat()
       },
       "exercises": {}
   }
   
   for exercise_type, gif_paths in reference_gifs.items():
       print(f"Processing {exercise_type}...")
       exercise_data = {
           "name": exercise_type,
           "phases": {}
       }
       
       valid_data = False
       # 여러 GIF의 데이터 통합
       for gif_path in gif_paths:
           phase_data = process_reference_gif(gif_path, exercise_type)
           
           if phase_data is not None:  # None 체크 추가
               valid_data = True
               # 기존 데이터와 통합 또는 새로운 데이터 추가
               for phase, data in phase_data.items():
                   if phase not in exercise_data["phases"]:
                       exercise_data["phases"][phase] = data
                   else:
                       # 여러 GIF의 각도 평균 계산
                       existing = exercise_data["phases"][phase]["reference_angles"]
                       new = data["reference_angles"]
                       for angle_name in existing:
                           existing[angle_name] = (existing[angle_name] + new[angle_name]) / 2
           else:
               print(f"Warning: Failed to process {gif_path}")
       
       if valid_data:  # 하나라도 성공한 데이터가 있는 경우만 추가
           database["exercises"][exercise_type] = exercise_data
       else:
           print(f"Error: No valid data for {exercise_type}")
   
   return database

if __name__ == "__main__":
   # 데이터베이스 생성
   database = create_exercise_database(reference_gifs)
   
   # JSON 파일로 저장
   output_path = os.path.join(BASE_DIR, "data/truth_values/exercise_templates.json")

   # 디렉토리가 없으면 생성
   os.makedirs(os.path.dirname(output_path), exist_ok=True)
   
   with open(output_path, 'w', encoding='utf-8') as f:
       json.dump(database, f, ensure_ascii=False, indent=2)
   print(f"Template saved to: {output_path}")