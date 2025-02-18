import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  bgmPlaying: false,
  bgmVolume: 0.5,  // 기본 볼륨 50%
};

const audioSlice = createSlice({
  name: 'audio',
  initialState,
  reducers: {
    setBgmPlaying: (state, action) => {
      state.bgmPlaying = action.payload;
    },
    setBgmVolume: (state, action) => {
      state.bgmVolume = action.payload;
    },
  },
});

export const { setBgmPlaying, setBgmVolume } = audioSlice.actions;
export default audioSlice.reducer; 