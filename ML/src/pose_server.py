# pose_server.py
import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import json
import os
import mediapipe as mp
import numpy as np
import cv2
from typing import Dict, Optional
from dataclasses import dataclass
import asyncio
import base64
import time
from exercise_keypoints import EXERCISE_KEYPOINTS

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@dataclass
class Session:
    websocket: WebSocket
    exercise_type: Optional[str]
    mode: str
    group_id: Optional[str] = None
    truth_data: Optional[dict] = None

class PoseServer:
    def __init__(self):
        self.sessions: Dict[str, Session] = {}
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            min_detection_confidence=0.7,
            min_tracking_confidence=0.7
        )
        self.truth_values = self._load_truth_values()

    def _load_truth_values(self) -> dict:
        truth_data = {}
        # 현재 파일의 경로를 기준으로 'data/truth_values' 경로 설정
        base_dir = os.path.dirname(os.path.abspath(__file__))
        truth_values_dir = os.path.join(base_dir, '../data/truth_values')

        for exercise_type in EXERCISE_KEYPOINTS.keys():
            try:
                file_path = os.path.join(truth_values_dir, f'{exercise_type.lower()}_angles.json')
                with open(file_path, 'r') as f:
                    truth_data[exercise_type] = json.load(f)
                    print(f"Loaded truth data for {exercise_type}")
            except FileNotFoundError:
                print(f"Warning: Truth data not found at {file_path}")
        return truth_data

    async def register(self, websocket: WebSocket, session_id: str, mode: str, 
                      exercise_type: Optional[str] = None, group_id: Optional[str] = None):
        await websocket.accept()
        truth_data = self.truth_values.get(exercise_type.upper()) if exercise_type else None
        self.sessions[session_id] = Session(
            websocket=websocket,
            exercise_type=exercise_type,
            mode=mode,
            group_id=group_id,
            truth_data=truth_data
        )
        print(f"Registered session {session_id} in {mode} mode")

    def remove(self, session_id: str):
        if session_id in self.sessions:
            print(f"Removing session {session_id}")
            self.sessions.pop(session_id)

    def update_exercise(self, session_id: str, exercise_type: str):
        if session_id in self.sessions:
            session = self.sessions[session_id]
            session.exercise_type = exercise_type.upper()
            session.truth_data = self.truth_values.get(exercise_type.upper())
            print(f"Updated session {session_id} to exercise {exercise_type}")

    def _process_frame(self, frame_data: str) -> tuple:
        img_bytes = base64.b64decode(frame_data.split(',')[1])
        nparr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        results = self.pose.process(frame_rgb)
        if not results.pose_landmarks:
            return None, None
            
        return results.pose_landmarks, frame

    def _calculate_angles(self, landmarks, exercise_type: str) -> dict:
        angles = {}
        exercise_config = EXERCISE_KEYPOINTS.get(exercise_type.upper())
        if not exercise_config:
            return angles

        for angle_name, points in exercise_config['angles']:
            p1_idx = self.mp_pose.PoseLandmark[points[0]].value
            p2_idx = self.mp_pose.PoseLandmark[points[1]].value
            p3_idx = self.mp_pose.PoseLandmark[points[2]].value

            p1 = landmarks.landmark[p1_idx]
            p2 = landmarks.landmark[p2_idx]
            p3 = landmarks.landmark[p3_idx]

            if all([p1.visibility > 0.5, p2.visibility > 0.5, p3.visibility > 0.5]):
                angle = self._calculate_angle_3d(p1, p2, p3)
                angles[angle_name] = angle

        return angles

    def _calculate_angle_3d(self, p1, p2, p3) -> float:
        v1 = np.array([p1.x - p2.x, p1.y - p2.y, p1.z - p2.z])
        v2 = np.array([p3.x - p2.x, p3.y - p2.y, p3.z - p2.z])
        
        v1_norm = np.linalg.norm(v1)
        v2_norm = np.linalg.norm(v2)
        
        if v1_norm == 0 or v2_norm == 0:
            return 0.0
            
        cos_angle = np.dot(v1, v2) / (v1_norm * v2_norm)
        angle = np.arccos(np.clip(cos_angle, -1.0, 1.0))
        return float(np.degrees(angle))

    def _calculate_accuracy(self, angles: dict, truth_data: dict) -> float:
        print("Input angles:", angles)
        print("Truth data:", truth_data)
        if not angles or not truth_data:
            return 0.0

        accuracies = []
        for angle_name, angle_value in angles.items():
            truth = truth_data.get(angle_name)
            if not truth:
                continue

            mean = truth['mean']
            std = truth['std']
            min_val = truth['min']
            max_val = truth['max']

            deviation = abs(angle_value - mean) / std
            accuracy = 100.0 * np.exp(-0.5 * deviation**2)
            
            if angle_value < min_val or angle_value > max_val:
                accuracy *= 0.5

            accuracies.append(accuracy)

        return float(np.mean(accuracies)) if accuracies else 0.0

    async def process_frame(self, session_id: str, frame_data: str):
        session = self.sessions.get(session_id)
        if not session or not session.exercise_type:
            return

        landmarks, frame = self._process_frame(frame_data)
        if landmarks is None:
            return

        angles = self._calculate_angles(landmarks, session.exercise_type)
        if not angles:
            return

        accuracy = self._calculate_accuracy(angles, session.truth_data)
        await self._send_results(session, accuracy, angles)

    async def _send_results(self, session: Session, accuracy: float, angles: dict):
        result = {
            "accuracy": accuracy,
            "angles": angles,
            "exercise_type": session.exercise_type,
            "timestamp": time.time()
        }

        try:
            if session.mode == "SINGLE":
                await session.websocket.send_json(result)
            elif session.mode == "MULTI" and session.group_id:
                group_sessions = [s for s in self.sessions.values() 
                                if s.group_id == session.group_id]
                await asyncio.gather(*[
                    s.websocket.send_json(result) for s in group_sessions
                ])
        except Exception as e:
            print(f"Error sending results: {e}")

pose_server = PoseServer()

@app.websocket("/game/solo/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    try:
        await pose_server.register(websocket, session_id, "SINGLE")
        while True:
            message = await websocket.receive_json()
            if 'exercise_type' in message:
                pose_server.update_exercise(session_id, message['exercise_type'])
            if 'frame_data' in message:
                await pose_server.process_frame(session_id, message['frame_data'])
    except WebSocketDisconnect:
        pose_server.remove(session_id)
    except Exception as e:
        print(f"Error in websocket connection: {e}")
        pose_server.remove(session_id)

if __name__ == "__main__":
    
    uvicorn.run(
        "pose_server:app", 
        host="0.0.0.0", 
        port=8000, 
        reload=True
    )