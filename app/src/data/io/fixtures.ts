/**
 * Synthetic CSV fixtures for the importer tests. Everything here is made up;
 * no real training log was used.
 */

/** Strong, classic comma layout. Weights are in the account's unit (the file does not say which). */
export const STRONG_CLASSIC = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2025-03-03 18:02:11,"Upper A",1h 5m,"Bench Press (Barbell)",1,80.0,8,0,0,"","Felt strong",8
2025-03-03 18:02:11,"Upper A",1h 5m,"Bench Press (Barbell)",2,80.0,8,0,0,"","Felt strong",8.5
2025-03-03 18:02:11,"Upper A",1h 5m,"Bench Press (Barbell)",3,80.0,7,0,0,"grinder","Felt strong",9.5
2025-03-03 18:02:11,"Upper A",1h 5m,"Lat Pulldown (Cable)",1,60.0,10,0,0,"","Felt strong",
2025-03-03 18:02:11,"Upper A",1h 5m,"Lat Pulldown (Cable)",2,60.0,9,0,0,"","Felt strong",
2025-03-03 18:02:11,"Upper A",1h 5m,"Plank",1,0,0,0,60,"","Felt strong",
2025-03-05 17:45:00,"Lower A",52m,"Squat (Barbell)",1,100.0,5,0,0,"","",
2025-03-05 17:45:00,"Lower A",52m,"Squat (Barbell)",2,100.0,5,0,0,"","",
2025-03-05 17:45:00,"Lower A",52m,"Zercher Carry (Barbell)",1,60.0,0,40,0,"","",
2025-03-05 17:45:00,"Lower A",52m,"Running",1,0,0,5.2,1560,"","",
2025-03-10 18:10:30,"Upper A",58m,"Bench Press (Barbell)",1,82.5,8,0,0,"","",
2025-03-10 18:10:30,"Upper A",58m,"Bench Press (Barbell)",2,82.5,7,0,0,"","",
2025-03-10 18:10:30,"Upper A",58m,"Bench Press (Barbell)",3,82.5,0,0,0,"missed","",
2025-03-10 18:10:30,"Upper A",58m,"Lat Pulldown (Cable)",1,62.5,10,0,0,"","",
2025-03-12 07:00:00,"Morning Workout",30m,"Pull Up",1,0,9,0,0,"","",
`

/** Strong, Android semicolon layout with unit columns. */
export const STRONG_SEMICOLON = `Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE;Distance;Distance Unit;Seconds;Notes;Workout Notes;Workout Duration
2025-04-01 06:30:00;Push;Overhead Press (Barbell);1;95;lbs;8;;0;;0;;;45m
2025-04-01 06:30:00;Push;Overhead Press (Barbell);2;95;lbs;7;8;0;;0;;;45m
2025-04-01 06:30:00;Push;Triceps Pushdown (Cable - Straight Bar);1;22,5;kg;12;;0;;0;;;45m
2025-04-01 06:30:00;Push;Running;1;0;;0;;2;mi;900;;;45m
`

/** Strong, newer layout with units in the headers and letter set orders. */
export const STRONG_NEW = `Workout #,Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds,Notes,Workout Notes
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),W,60,5,,,,,
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),1,110,5,8,,,,
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),2,110,5,9,,,,
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),D,90,8,,,,,
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),F,80,12,,,,,
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),Rest Timer,,,,,180,,
1,2025-05-01 18:00:00,Legs,3300,Squat (Barbell),Note,,,,,,Knees out,
1,2025-05-01 18:00:00,Legs,3300,Rowing Machine,1,,,,2000,480,,
2,2025-05-01 18:00:00,Legs,1200,Leg Press,1,180,10,,,,,
`

/** Hevy, metric account. */
export const HEVY_METRIC = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Bench Press (Barbell)",,"Pause on chest",0,"warmup",40,10,,,
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Bench Press (Barbell)",,"Pause on chest",1,"normal",80,8,,,8
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Bench Press (Barbell)",,"Pause on chest",2,"normal",80,7,,,9
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Bench Press (Barbell)",,"Pause on chest",3,"dropset",60,10,,,
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Lateral Raise (Dumbbell)",1,"",0,"normal",10,15,,,
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Triceps Rope Pushdown",1,"",0,"failure",25,14,,,
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Lateral Raise (Dumbbell)",1,"",1,"normal",10,14,,,
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Plank",,"",0,"normal",,,,75,
"Push Day","17 Jan 2025, 18:30","17 Jan 2025, 19:42","Good energy","Running",,"",0,"normal",,,3.5,1200,
"Push Day","24 Jan 2025, 18:15","24 Jan 2025, 19:20","","Bench Press (Barbell)",,"",0,"normal",82.5,8,,,8.5
"Push Day","24 Jan 2025, 18:15","24 Jan 2025, 19:20","","Sled Push",,"",0,"normal",120,,0.04,,
"Push Day","24 Jan 2025, 18:15","24 Jan 2025, 19:20","","Bench Press (Barbell)",,"",0,"normal",70,12,,,
`

/** Hevy, imperial account. */
export const HEVY_IMPERIAL = `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe
Pull Day,"3 Feb 2025, 07:05","3 Feb 2025, 08:00",,Deadlift (Barbell),,,0,normal,315,5,,,9
Pull Day,"3 Feb 2025, 07:05","3 Feb 2025, 08:00",,Running,,,0,normal,,,1.5,780,
`
