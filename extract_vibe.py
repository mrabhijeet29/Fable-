import zipfile, os, sys
zip_path = '/Users/abhijeetkathwate/Vibe-Workflow.zip'
extract_root = '/Users/abhijeetkathwate/Vibe-Workflow'
os.makedirs(extract_root, exist_ok=True)
with zipfile.ZipFile(zip_path, 'r') as z:
    # The zip contains a top‑level folder like Vibe-Workflow-main; extract its contents directly
    for member in z.namelist():
        # Strip the first path component
        parts = member.split('/', 1)
        if len(parts) == 2:
            target_path = os.path.join(extract_root, parts[1])
        else:
            target_path = os.path.join(extract_root, parts[0])
        if member.endswith('/'):
            os.makedirs(target_path, exist_ok=True)
        else:
            # Ensure directory exists
            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            with open(target_path, 'wb') as out_f:
                out_f.write(z.read(member))
print('Extraction complete')
