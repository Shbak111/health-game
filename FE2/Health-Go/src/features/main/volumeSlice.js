import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  volume: 50, // 기본 볼륨 50%
};

const volumeSlice = createSlice({
  name: "volume",
  initialState,
  reducers: {
    setVolume: (state, action) => {
      state.volume = action.payload;
    },
  },
});

export const { setVolume } = volumeSlice.actions;
export default volumeSlice.reducer;
