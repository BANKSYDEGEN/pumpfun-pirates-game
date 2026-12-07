cd /workspace/clothes-holes-work/boots
declare -A TOP=( [boots_buckle]=0.2827 [boots_cavalier]=0.2900 [boots_classic]=0.2816 [boots_gold]=0.2778 [boots_sea]=0.2873 [shoes_buckle]=0.1667 )
declare -A TM=( [boots_buckle]=0.2764 [boots_cavalier]=0.3471 [boots_classic]=0.2311 [boots_gold]=0.2814 [boots_sea]=0.2589 [shoes_buckle]=0.1573 )
for id in ${IDS:-${!TOP[@]}}; do for l in hi lo; do
 echo "BOOTTOP=${TOP[$id]} TOPM=${TM[$id]} FLOOR=1 LEGW=1 PEAK=1.0 ENV=1.04 ENVALL=1 timeout 900 /workspace/tools/blender/blender -b -noaudio --python fitm.py -- cloth dec/${id}_male_$l.glb fit/${id}_female_$l.glb $l 0.004 > logs/${id}_$l.log 2>&1"
done; done | xargs -P 4 -I{} sh -c "{}"
grep -h FIT logs/*.log
A=/workspace/emerly-clothes-holes/assets/pirates/items/v7f_fit
for id in "${!TOP[@]}"; do for l in hi lo; do node pack.mjs fit/${id}_female_$l.glb out/${id}_female_$l.glb >/dev/null && cp out/${id}_female_$l.glb $A/; done; done
# [clothes capes] her capes from his V7 capes (seg mode keeps his authored cape skin; BONEK = knots from both rigs' joints):
# for c in cape_captain cape_royal cape_tattered; do for l in hi lo; do BONEK=1 SPATIAL=0.03 blender -b -noaudio --python fitm.py -- seg dec/${c}_male_$l.glb fit/${c}_female_$l.glb $l 0.006; done; done
