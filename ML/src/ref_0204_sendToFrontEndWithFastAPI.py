import os
import cv2
import mediapipe as mp
import numpy as np
import json
from datetime import datetime
from PIL import Image
import base64
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import asyncio

# MediaPipe Pose 랜드마크의 키포인트 인덱스 매핑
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

class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type=None):
        self.debug_mode = False
        self.exercise_type = exercise_type if exercise_type else "SQUAT"
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=0,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        
        #멀티스레드
        cv2.setNumThreads(4)

        current_dir = os.path.dirname(os.path.abspath(__file__))
        parent_dir = os.path.dirname(current_dir)
        template_path = os.path.join(parent_dir, 'data', 'truth_values', 'exercise_templates_prev_one.json')
        print(f"Loading templates from: {template_path}")
        
        with open(template_path, 'r', encoding='utf-8') as f:
            self.templates = json.load(f)
        
        self.angle_buffers = {
            'hip_angle': [],
            'knee_angle': [],
            'ankle_angle': []
        }
        self.angle_buffer_size = 7

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        p1_idx = KEYPOINT_DICT[p1_name]
        p2_idx = KEYPOINT_DICT[p2_name]
        p3_idx = KEYPOINT_DICT[p3_name]
        
        p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
        p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
        p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
        
        v1 = p1 - p2
        v2 = p3 - p2
        
        cosine_angle = np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2))
        angle = np.arccos(np.clip(cosine_angle, -1.0, 1.0))
        return np.degrees(angle)
    
    def smooth_angle(self, angle_name, new_angle):
        buffer = self.angle_buffers[angle_name]
        buffer.append(new_angle)
        if len(buffer) > self.angle_buffer_size:
            buffer.pop(0)
        weights = np.exp(np.linspace(0, 1, len(buffer)))
        weighted_mean = np.average(buffer, weights=weights)
        return weighted_mean

    def calculate_angle_accuracy(self, current_angles, exercise_type, frame_count):
        try:
            template_idx = (frame_count - 1) // 30
            if exercise_type not in self.templates:
                print(f"Exercise type {exercise_type} not found in templates")
                return None
                
            template_data = self.templates[exercise_type]['template']
            if template_idx >= len(template_data):
                template_idx = template_idx % len(template_data)
            
            current_angles_list = [
                current_angles.get('hip_angle', 0),
                current_angles.get('knee_angle', 0),
                current_angles.get('ankle_angle', 0)
            ]
            
            template_angles = template_data[template_idx]
            differences = [abs(curr - temp) for curr, temp in zip(current_angles_list, template_angles)]
            avg_difference = sum(differences) / len(differences)
            accuracy = max(0, 100 - (avg_difference * 2))
            
            if self.debug_mode:
                print(f"\nTemplate matching details (Frame {frame_count}):")
                print(f"Current angles: {current_angles_list}")
                print(f"Template angles: {template_angles}")
                print(f"Calculated accuracy: {accuracy:.2f}%")
                
            return accuracy
                
        except Exception as e:
            print(f"Error calculating accuracy: {str(e)}")
            if self.debug_mode:
                import traceback
                print(traceback.format_exc())
        return None

    def analyze_frame(self, frame, exercise_type, frame_count):
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark
        current_angles = {
            'hip_angle': self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE'),
            'knee_angle': self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE'),
            'ankle_angle': self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        }
        
        smoothed_angles = {
            angle_name: self.smooth_angle(angle_name, angle_value)
            for angle_name, angle_value in current_angles.items()
        }
        
        accuracy = self.calculate_angle_accuracy(smoothed_angles, exercise_type, frame_count)
        
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            self.mp_pose.POSE_CONNECTIONS
        )
        
        # Base64로 인코딩된 이미지 생성
        _, buffer = cv2.imencode('.jpg', annotated_frame)
        base64_image = base64.b64encode(buffer).decode('utf-8')
        
        return {
            "timestamp": datetime.now().isoformat(),
            "frame_count": frame_count,
            "exercise_type": exercise_type,
            "current_angles": smoothed_angles,
            "angle_accuracy": accuracy,
            "image": base64_image
        }

# def get_gif_frames(gif_path):
#     frames = []
#     try:
#         gif = Image.open(gif_path)
#         for frame_idx in range(gif.n_frames):
#             gif.seek(frame_idx)
#             rgb_frame = Image.new("RGB", gif.size, (255, 255, 255))
#             rgb_frame.paste(gif, mask=gif.convert('RGBA').split()[3])
#             opencv_frame = cv2.cvtColor(np.array(rgb_frame), cv2.COLOR_RGB2BGR)
#             frames.append(opencv_frame)
#         return frames
#     except Exception as e:
#         print(f"Error loading GIF: {str(e)}")
#         return None

# FastAPI 앱 생성
app = FastAPI()

@app.get("/health")
def health_check():
    return {"status": "OK"}

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # React 앱의 주소
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """ WebSocket을 통해 실시간으로 웹캠 데이터를 분석하고 클라이언트에 전송 """
    await websocket.accept()
    print("WebSocket connection established")
    
    analyzer = ExercisePhaseAnalyzer()
    exercise_type = "SQUAT"
    
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)  # 웹캠 사용

    if not cap.isOpened():
        print("Error: Could not open webcam.")
        return

    frame_count = 0

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                print("Error: Could not read frame from webcam.")
                break
            
            frame_count += 1
            result = analyzer.analyze_frame(frame, exercise_type, frame_count)
            if result is not None:
                await websocket.send_json(result)

            await asyncio.sleep(0.067)

    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        cap.release()
        print("WebSocket connection closed")

# @app.websocket("/ws")
# async def websocket_endpoint(websocket: WebSocket):
#     await websocket.accept()
#     print("WebSocket connection established")
    
#     analyzer = ExercisePhaseAnalyzer()
#     exercise_type = "SQUAT"

#     # GIF 파일 경로 설정
#     current_dir = os.path.dirname(os.path.abspath(__file__))
#     parent_dir = os.path.dirname(current_dir)
#     gif_path = os.path.join(parent_dir, 'data', 'gifs', 'refactored', 'squat_10.gif')
#     print(f"\nLoading GIF from: {gif_path}")

#     frames = get_gif_frames(gif_path)
#     if frames is None:
#         print("Error: Could not load GIF file")
#         return

#     print(f"\nLoaded GIF with {len(frames)} frames")
#     frame_count = 0

#     try:
#         while True:
#             if frame_count >= len(frames):
#                 frame_count = 0  # GIF 반복을 위해 리셋
            
#             frame = frames[frame_count]
#             frame_count += 1

#             result = analyzer.analyze_frame(frame, exercise_type, frame_count)
#             if result is not None:
#                 # 웹소켓으로 결과 전송
#                 await websocket.send_json(result)
                
#                 # 콘솔에도 결과 출력
#                 print("\n" + "="*50)
#                 print(f"Frame: {frame_count}")
#                 print("\nCurrent Angles:")
#                 for angle_name, angle_value in result['current_angles'].items():
#                     print(f"  {angle_name}: {angle_value:.2f}°")
#                 if result.get('angle_accuracy') is not None:
#                     print(f"\nAccuracy: {result['angle_accuracy']:.2f}%")

#             await asyncio.sleep(0.03)  # 프레임 간 딜레이

#     except Exception as e:
#         print(f"WebSocket error: {str(e)}")
#     finally:
#         print("WebSocket connection closed")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)