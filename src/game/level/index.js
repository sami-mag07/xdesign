import { greyForest } from './greyForest.js'
import { owlsTree } from './owlsTree.js'
import { brokenBridge } from './brokenBridge.js'
import { tallWall } from './tallWall.js'
import { owlsStorm } from './owlsStorm.js'

// Levels 1 and 2 tell the story of the colour coming back; levels 3 to 5 are the owl's tests,
// each harder, each asking the player to build their own way with the crane they draw.
export const levels = [greyForest, owlsTree, brokenBridge, tallWall, owlsStorm]
export const level = levels[0]
