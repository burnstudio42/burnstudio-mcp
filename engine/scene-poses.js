    const builtinPoses = [
      { key: 'poseAttention', parts: {} },
      {
        key: 'poseIdle',
        parts: {
          head: { rotation: [-2, 8, 0] },
          rightArm: { rotation: [6, 0, -4] },
          leftArm: { rotation: [-8, 0, 4] },
          rightLeg: { rotation: [2, 0, -1] },
          leftLeg: { rotation: [-2, 0, 1] }
        }
      },
      {
        key: 'poseWalk',
        parts: {
          head: { rotation: [0, 5, 0] },
          rightArm: { rotation: [-32, 0, -4] },
          leftArm: { rotation: [32, 0, 4] },
          rightLeg: { rotation: [34, 0, 0] },
          leftLeg: { rotation: [-34, 0, 0] }
        }
      },
      {
        key: 'poseRun',
        parts: {
          body: { rotation: [12, 0, 0], position: [0, -0.5, 0] },
          head: { rotation: [-10, 0, 0] },
          rightArm: { rotation: [-58, 0, -8] },
          leftArm: { rotation: [52, 0, 8] },
          rightLeg: { rotation: [55, 0, 0] },
          leftLeg: { rotation: [-50, 0, 0] }
        }
      },
      {
        key: 'poseWave',
        parts: {
          head: { rotation: [-5, -10, 6] },
          rightArm: { rotation: [-135, -10, -22] },
          leftArm: { rotation: [8, 0, 6] }
        }
      },
      {
        key: 'poseSit',
        parts: {
          body: { position: [0, -10, 0] },
          head: { rotation: [4, 0, 0], position: [0, -10, 0] },
          rightArm: { rotation: [-76, -8, -6], position: [0, -10, 0] },
          leftArm: { rotation: [-76, 8, 6], position: [0, -10, 0] },
          rightLeg: { rotation: [-90, -6, 0], position: [0, -10, 0] },
          leftLeg: { rotation: [-90, 6, 0], position: [0, -10, 0] }
        }
      },
      {
        key: 'poseJump',
        parts: {
          body: { position: [0, 3, 0] },
          head: { rotation: [-8, 0, 0], position: [0, 3, 0] },
          rightArm: { rotation: [-125, 0, -18], position: [0, 3, 0] },
          leftArm: { rotation: [-110, 0, 18], position: [0, 3, 0] },
          rightLeg: { rotation: [-28, 0, 0], position: [0, 3, 0] },
          leftLeg: { rotation: [22, 0, 0], position: [0, 3, 0] }
        }
      },
      {
        key: 'poseGuard',
        parts: {
          body: { rotation: [6, -24, 0] },
          head: { rotation: [-4, 22, 0] },
          rightArm: { rotation: [-68, 18, -12] },
          leftArm: { rotation: [-52, -24, 14] },
          rightLeg: { rotation: [16, -12, -4] },
          leftLeg: { rotation: [-18, 12, 4] }
        }
      }
    ];
window.scenePoses=Object.fromEntries(builtinPoses.map(p=>[p.key.slice(4).toLowerCase(),p.parts]));
