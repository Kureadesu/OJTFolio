-- Optional, read-only. Run as an administrator in the Supabase SQL Editor.
-- Counts all objects in this bucket, including unreferenced uploads.
with per_student as (
  select split_part(name,'/',1) as folder, count(*) as files,
         sum(coalesce((metadata->>'size')::bigint,0)) as bytes
  from storage.objects where bucket_id='ojt-files' group by 1
)
select count(*) as folders_with_files,
       coalesce(sum(files),0) as total_files,
       round(coalesce(sum(bytes),0)/1000000,2) as bucket_mb,
       round(avg(bytes)/1000000,2) as average_mb_per_folder,
       round(max(bytes)/1000000,2) as largest_folder_mb,
       floor(800000000/nullif(avg(bytes),0)) as estimated_total_students_at_800mb
from per_student;
