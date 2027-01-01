"""Hand-keyed action accents in local pose space, timed in seconds."""
import math

# time, spine, head yaw, hip height offset, wrist x/y, opposite wrist x/y
KEYS = {
    "brag": [(0,0,0,0,0,0,0,0),(.17,-6,12,9,14,20,-14,18),
             (.36,5,-9,-4,-8,-12,9,-28),(.68,2,-5,0,0,0,4,-16),(1.3,-3,3,2,4,4,-4,5)],
    "protest": [(0,0,0,0,0,0,0,0),(.19,9,18,12,30,70,-18,35),
                (.5,-5,-8,-5,5,-18,-15,-45),(1.3,4,13,4,20,22,-5,12),
                (1.7,-8,-14,9,5,55,-22,78),(2.1,-2,0,0,8,22,-7,22),
                (2.65,8,25,5,18,-32,-10,9),(3.35,-6,-12,-4,10,6,-15,-36),
                (4.55,1,4,8,22,68,-18,54)],
    "launch": [(0,0,0,0,0,0,0,0),(.55,-4,-8,5,12,15,-12,15),
               (.83,-10,-14,18,32,40,-32,40),(1.04,6,8,-10,-4,-42,4,-42)]
}

def act(pose, action, seconds):
    p = pose.copy()
    keys = KEYS[action]
    for a,b in zip(keys,keys[1:]):
        if seconds <= b[0]:
            break
    u = min(1., max(0., (seconds-a[0])/(b[0]-a[0])))
    w = u*u*(3.-2.*u)
    for name,x,y in zip(("spine_lean","head_yaw","hip_y","lh_x","lh_y","rh_x","rh_y"),a[1:],b[1:]):
        p[name] += x+(y-x)*w
    p["chest_yaw"] += 5.*math.sin(seconds*5.)
    if action == "protest":
        p["chest_yaw"] *= .32
        p["rh_z"] = 24.
        p["lh_z"] = 28.
        p["rh_x"] = max(151., p["rh_x"])
        p["lh_x"] = min(-145., p["lh_x"])
    return p
