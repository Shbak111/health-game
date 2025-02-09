import os
import cv2
import mediapipe as mp
import numpy as np
import json
from datetime import datetime
import base64
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import asyncio
import logging
from typing import Set

# 로깅 설정
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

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

class ExerciseAnalyzer:
    def __init__(self):
        # 동적/정적 운동 구분
        self.static_exercises = {'플랭크', '사이드 스탭'}
        self.dynamic_exercises = {
            '버피', '점프 스쿼트', '점핑 잭', '팔굽혀펴기', 
            '맨손 데드리프트', '런지', '스쿼트', '마운틴 클라이머'
        }
        
        # 운동별 상태 추적
        self.exercise_states = {
            'current_exercise': None,
            'rep_count': 0,
            'accuracy_sum': 0.0,
            'accuracy_count': 0,
            'phase': 'ready',  # ready, up, down
            'prev_angles': None,
            'start_time': None,
            'last_minute_reset': None,
            'current_minute_stats': {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            },
            'last_minute_result': None  # 마지막 1분 결과 저장
        }
        
        # 운동별 각도 임계값 설정
        self.exercise_thresholds = {
            '스쿼트': {'knee_angle': 130},
            '런지': {'knee_angle': 120},
            '버피': {'hip_angle': 150},
            '점프 스쿼트': {'knee_angle': 140},
            '맨손 데드리프트': {'hip_angle': 160}
        }

    def is_static_exercise(self, exercise_type):
        return exercise_type in self.static_exercises

    def _check_minute_completion(self):
        """1분이 경과했는지 확인하고 결과 반환"""
        current_time = datetime.now()
        minute_completed = False
        
        if self.exercise_states['start_time'] is None:
            self.exercise_states['start_time'] = current_time
            self.exercise_states['last_minute_reset'] = current_time
            return minute_completed, None
        
        # 마지막 리셋으로부터 1분이 지났는지 확인
        time_since_reset = (current_time - self.exercise_states['last_minute_reset']).total_seconds()
        
        if time_since_reset >= 60:
            minute_completed = True
            
            # 현재 1분 통계로 결과 생성
            current_stats = self.exercise_states['current_minute_stats']
            avg_accuracy = 0
            if current_stats['accuracy_count'] > 0:
                avg_accuracy = current_stats['accuracy_sum'] / current_stats['accuracy_count']
            
            # 결과 저장
            self.exercise_states['last_minute_result'] = {
                'minute_number': int((current_time - self.exercise_states['start_time']).total_seconds() / 60),
                'rep_count': current_stats['rep_count'] if not self.is_static_exercise(self.exercise_states['current_exercise']) else None,
                'average_accuracy': round(avg_accuracy, 2)
            }
            
            # 새로운 1분을 위한 통계 초기화
            self.exercise_states['current_minute_stats'] = {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            }
            self.exercise_states['last_minute_reset'] = current_time
            
            return minute_completed, self.exercise_states['last_minute_result']
        
        return minute_completed, None

    def analyze_exercise(self, exercise_type, current_angles, accuracy):
        """
        운동 분석 및 개수 세기
        returns: tuple (current_stats, minute_result)
        minute_result is None if minute is not completed
        """
        if exercise_type != self.exercise_states['current_exercise']:
            self._reset_exercise_state(exercise_type)
        
        minute_completed, minute_result = self._check_minute_completion()
        
        if self.is_static_exercise(exercise_type):
            current_stats = self._analyze_static_exercise(accuracy)
        else:
            current_stats = self._analyze_dynamic_exercise(current_angles, accuracy)
            
        return current_stats, minute_result

    def _reset_exercise_state(self, exercise_type):
        """운동이 변경될 때 상태 초기화"""
        current_time = datetime.now()
        self.exercise_states = {
            'current_exercise': exercise_type,
            'rep_count': 0,
            'accuracy_sum': 0.0,
            'accuracy_count': 0,
            'phase': 'ready',
            'prev_angles': None,
            'start_time': current_time,
            'last_minute_reset': current_time,
            'current_minute_stats': {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            },
            'last_minute_result': None
        }

    def _analyze_static_exercise(self, accuracy):
        """정적 운동 분석"""
        if accuracy is not None:
            self.exercise_states['accuracy_sum'] += accuracy
            self.exercise_states['accuracy_count'] += 1
            self.exercise_states['current_minute_stats']['accuracy_sum'] += accuracy
            self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        
        # 전체 평균 정확도 계산
        total_avg_accuracy = 0
        if self.exercise_states['accuracy_count'] > 0:
            total_avg_accuracy = self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count']
        
        return {
            'exercise_type': self.exercise_states['current_exercise'],
            'total_stats': {
                'rep_count': None,  # 정적 운동은 개수를 세지 않음
                'average_accuracy': round(total_avg_accuracy, 2)
            },
            'in_progress': {
                'rep_count': None,
                'elapsed_time': (datetime.now() - self.exercise_states['last_minute_reset']).total_seconds()
            }
        }

    def _analyze_dynamic_exercise(self, current_angles, accuracy):
        """동적 운동 분석"""
        if not current_angles or self.exercise_states['current_exercise'] not in self.exercise_thresholds:
            return None

        threshold = self.exercise_thresholds[self.exercise_states['current_exercise']]
        primary_angle = list(threshold.keys())[0]
        threshold_value = threshold[primary_angle]
        
        if accuracy is not None:
            self.exercise_states['accuracy_sum'] += accuracy
            self.exercise_states['accuracy_count'] += 1
            self.exercise_states['current_minute_stats']['accuracy_sum'] += accuracy
            self.exercise_states['current_minute_stats']['accuracy_count'] += 1

        if self.exercise_states['prev_angles'] is None:
            self.exercise_states['prev_angles'] = current_angles
            return self._get_current_state()

        current_angle = current_angles.get(primary_angle, 0)

        # 운동 단계 분석
        if self.exercise_states['phase'] == 'ready':
            if current_angle < threshold_value:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if current_angle > threshold_value:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'

        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _get_current_state(self):
        """현재 운동 상태 반환"""
        total_avg_accuracy = 0
        if self.exercise_states['accuracy_count'] > 0:
            total_avg_accuracy = self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count']

        return {
            'exercise_type': self.exercise_states['current_exercise'],
            'total_stats': {
                'rep_count': self.exercise_states['rep_count'],
                'average_accuracy': round(total_avg_accuracy, 2)
            },
            'in_progress': {
                'rep_count': self.exercise_states['current_minute_stats']['rep_count'],
                'elapsed_time': (datetime.now() - self.exercise_states['last_minute_reset']).total_seconds()
            }
        }

class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    @property
    def count(self):
        return len(self.active_connections)

class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type=None):
        self.debug_mode = False
        self.exercise_type = exercise_type if exercise_type else "SQUAT"
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        
        cv2.setNumThreads(4)

        try:
            current_dir = os.path.dirname(os.path.abspath(__file__))
            parent_dir = os.path.dirname(current_dir)
            template_path = os.path.join(parent_dir, 'data', 'truth_values', 'exercise_templates_prev_one.json')
            
            with open(template_path, 'r', encoding='utf-8') as f:
                self.templates = json.load(f)
        except Exception as e:
            logger.error(f"Error loading templates: {e}")
            self.templates = {"SQUAT": {"template": [[180, 180, 180]]}}
        
        self.angle_buffers = {
            'hip_angle': [],
            'knee_angle': [],
            'ankle_angle': []
        }
        self.angle_buffer_size = 7
        self.cap = None
        self.exercise_analyzer = ExerciseAnalyzer()

    def initialize_camera(self):
        if self.cap is None or not self.cap.isOpened():
            self.cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
            if not self.cap.isOpened():
                raise RuntimeError("Could not open webcam")
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        return self.cap

    def release_camera(self):
        if self.cap is not None:
            self.cap.release()
            self.cap = None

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
            
            return accuracy
                
        except Exception as e:
            logger.error(f"Error calculating accuracy: {str(e)}")
            return None

        def analyze_frame(self, frame, exercise_type, frame_count):
            try:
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
                
                # 운동 분석 결과 얻기
                current_stats, minute_result = self.exercise_analyzer.analyze_exercise(
                    exercise_type, 
                    smoothed_angles, 
                    accuracy
                )
                
                mp_drawing = mp.solutions.drawing_utils
                annotated_frame = frame.copy()
                mp_drawing.draw_landmarks(
                    annotated_frame,
                    results.pose_landmarks,
                    self.mp_pose.POSE_CONNECTIONS
                )
                
                _, buffer = cv2.imencode('.jpg', annotated_frame)
                base64_image = base64.b64encode(buffer).decode('utf-8')
                
                response = {
                    "timestamp": datetime.now().isoformat(),
                    "frame_count": frame_count,
                    "exercise_type": exercise_type,
                    "current_angles": smoothed_angles,
                    "angle_accuracy": accuracy,
                    "image": base64_image,
                    "exercise_stats": current_stats
                }
                
                # 1분이 완료되었을 때 결과 추가
                if minute_result:
                    response["minute_complete"] = minute_result
                
                return response
                
            except Exception as e:
                logger.error(f"Error in analyze_frame: {e}")
                return None

app = FastAPI()
manager = ConnectionManager()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "OK", "active_connections": manager.count}

async def process_frames(websocket: WebSocket, analyzer: ExercisePhaseAnalyzer):
    frame_count = 0
    consecutive_errors = 0
    max_consecutive_errors = 5

    while True:
        try:
            cap = analyzer.initialize_camera()
            ret, frame = cap.read()
            
            if not ret:
                consecutive_errors += 1
                if consecutive_errors >= max_consecutive_errors:
                    logger.error("Too many consecutive frame read errors")
                    await asyncio.sleep(1)
                    analyzer.release_camera()  # 카메라 재초기화를 위해 해제
                    consecutive_errors = 0
                    continue
                await asyncio.sleep(0.1)
                continue

            consecutive_errors = 0
            frame_count += 1
            
            result = analyzer.analyze_frame(frame, "SQUAT", frame_count)
            if result is not None:
                await websocket.send_json(result)
                
                if frame_count % 30 == 0:
                    logger.info(f"Processed frame {frame_count}")
                    if result.get('angle_accuracy') is not None:
                        logger.info(f"Accuracy: {result['angle_accuracy']:.2f}%")

            await asyncio.sleep(0.03)

        except WebSocketDisconnect:
            break
        except Exception as e:
            logger.error(f"Error in process_frames: {e}")
            await asyncio.sleep(1)
            continue

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    analyzer = ExercisePhaseAnalyzer()
    
    try:
        await manager.connect(websocket)
        logger.info("New WebSocket connection established")
        
        while True:
            try:
                await process_frames(websocket, analyzer)
            except Exception as e:
                logger.error(f"Error in main websocket loop: {e}")
                await asyncio.sleep(1)
                continue

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected")
    except Exception as e:
        logger.error(f"Unexpected error in websocket_endpoint: {e}")
    finally:
        manager.disconnect(websocket)
        analyzer.release_camera()
        logger.info("Cleaned up resources")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)