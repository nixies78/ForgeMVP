# fg_marker_component - marks a place by kind ("start", "gallery", "spawn"...). No logic (uefn-pack 0.2.0).
# Put it on an empty entity (with a transform) where the spot should be.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }

fg_marker_component<public> := class<final_super>(component):
    @editable
    Kind<public>:string = "start"
